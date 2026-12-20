# 04 - Performance optimization and measurement checklist

Use this document to plan, measure and improve a project from the user interface to the database. Copy it into the repository as 04-performance-optimization.md. Start with one important user journey. Apply only relevant sections and record why others are out of scope.

| Project record | Enter before testing |
| --- | --- |
| Product, environment, version and owner | |
| Critical journeys and user groups | |
| Supported devices, regions and networks | |
| Normal and peak traffic, concurrency and data volume | |
| Baseline build and candidate build | |
| Performance targets, review period and approver | |
| Dashboard, trace and test report links | |

**Working rule** Measure first. Identify the slowest part of the critical path, change one thing, then repeat the same test. Mark a checkbox complete only when evidence supports it. Preserve authorization, tenant isolation, accuracy, accessibility and durability throughout.

## 1. Define success before changing code

- [ ] **M01** Choose user-visible outcomes. For a marketplace, measure search submission to usable results, product navigation to visible content, checkout to durable confirmation and admin report request to completed export.
- [ ] **M02** Define each timer's start, end and failure condition. Track abandoned, canceled, timed-out and failed attempts separately. Include attempts that never reach the backend where client instrumentation permits.
- [ ] **M03** Set a service level objective (SLO) for each critical journey. Record the eligible population, threshold, measurement window, minimum sample size and action on breach.
- [ ] **M04** Record baseline distributions by route template, release, device class, region and cache state. Compare equivalent groups. Show sample counts and flag sparse data.
- [ ] **M05** Use real user monitoring (RUM) for actual experience, repeatable synthetic tests for regressions and traces or profiles to locate causes. Keep these datasets separate.

### Published browser targets

For web pages, evaluate all three Core Web Vitals at the 75th percentile of eligible field observations, separately for mobile and desktop. Use a rolling 28-day view for trends and a shorter release view for early warning. Insufficient data means unverified.

| Metric | What the user experiences | Good | Needs improvement | Poor |
| --- | --- | --- | --- | --- |
| Largest Contentful Paint (LCP) | When the largest eligible visible content appears | ≤ 2.5 s | > 2.5 to 4 s | > 4 s |
| Interaction to Next Paint (INP) | Responsiveness to interactions | ≤ 200 ms | > 200 to 500 ms | > 500 ms |
| Cumulative Layout Shift (CLS) | Unexpected movement of visible content | ≤ 0.10 | > 0.10 to 0.25 | > 0.25 |

Source [Google web.dev Core Web Vitals](https://web.dev/articles/vitals). A lab run helps diagnose problems. It cannot establish a field pass. Track client-side route transitions separately when page-level measurements hide them.

### Example starting budgets for a web application

The numbers below illustrate a review policy. Replace them with targets based on user expectations, current measurements, traffic, cost and contractual obligations. They are not universal standards.

| Scope | Example target | Measure under these conditions |
| --- | --- | --- |
| Search to usable results | p95 ≤ 1.5 s | Representative midrange phone, defined network profile |
| Initial JavaScript | ≤ 200 KiB compressed | Cold entry to the main public route, include third parties |
| Search API | p95 ≤ 300 ms and p99 ≤ 800 ms | 100 requests/s for 20 minutes after warm-up, realistic query mix |
| Database work for search | p95 ≤ 100 ms | Per-request DB spans on the critical path, same load |
| Asynchronous export | 99% complete within 5 min | Agreed file size and peak queue depth |
| Successful service | ≥ 99.9% good requests over 30 days | Define eligible requests and correct responses in advance |
| Regression review | Investigate repeatable p95 increase > 10% | Same workload and hardware, sufficient samples, beyond normal variation |

A request can meet its endpoint budget while the screen remains slow. Measure end to end. Never add p95 values from separate systems to calculate a journey percentile. Use individual traces to see sequential work and overlapping spans.

### Metric calculations

| Measure | Calculation or interpretation |
| --- | --- |
| p50, p75, p95, p99 | Duration at or below which 50%, 75%, 95% or 99% of observations fall. Retain raw observations or merge compatible histograms before computing a fleet percentile. |
| Throughput | Completed operations divided by elapsed seconds. Report successful operations, offered traffic and dropped work separately. |
| Error rate | Failed eligible attempts divided by all eligible attempts × 100. Break down timeout, capacity rejection, dependency failure and application error. |
| Good-event ratio | Correct eligible operations completed within the agreed limit divided by all eligible attempts × 100. Count each attempt once. |
| Error budget | Eligible events × (1 − SLO as a fraction). At 99.9% over 1,000,000 events, 1,000 bad events consume the budget. |
| Burn rate | Observed bad-event fraction divided by allowed bad-event fraction. At 0.5% bad against a 0.1% allowance, burn is 5×. |
| Cache hit rate | Hits divided by hits plus misses × 100. Separate bypasses, stale responses, revalidations and bytes saved. |
| Queue delay | Processing start minus enqueue time. Also track oldest pending age and completion minus enqueue time. |
| Capacity headroom | (Sustainable capacity − observed demand) divided by sustainable capacity × 100, using the same traffic mix and SLOs. |
| Change in latency | (Candidate − baseline) divided by baseline × 100. A drop from 400 to 300 ms is −25%. |
| Unit cost | Attributable compute, storage, database, transfer and service costs divided by successful business operations. |

For zero denominators, report unavailable. A quiet service with no requests has no observed success rate.

## 2. Frontend and browser

| Area | Track | First diagnostic |
| --- | --- | --- |
| Navigation | DNS, connection, TLS, time to first byte (TTFB), first contentful paint (FCP), LCP | Compare the network waterfall with server timing |
| Interaction | INP, input delay, handler duration, presentation delay, long tasks over 50 ms, lab total blocking time | Profile a slow click, typing and scrolling on a real device |
| Rendering | CLS, layout recalculation, paint time, dropped frames, DOM count | Inspect layout shift sources and rendering traces |
| Delivery | Compressed and decoded bytes by type, request count, cache reuse, unused CSS and JS | Compare cold and repeat visits by route |
| Runtime | Heap after repeated navigation, detached nodes, render count, hydration time, JS errors | Compare profiles after identical interaction cycles |

- [ ] **F01** Identify the LCP element per page type. Make its resource discoverable early, size it for the viewport and avoid lazy-loading the primary image. Preload only proven critical resources.
- [ ] **F02** Serve responsive images with suitable formats and compression. Set dimensions or aspect ratios. Lazy-load offscreen media. Avoid downloading desktop assets on phones.
- [ ] **F03** Split code by route and expensive feature. Remove unused dependencies and duplicate libraries. Defer nonessential scripts and give third-party widgets a byte and CPU budget.
- [ ] **F04** Reduce render-blocking CSS. Subset fonts while preserving supported languages, choose compatible fallbacks and reserve space for banners, ads and asynchronous content.
- [ ] **F05** Break up long tasks, move CPU-heavy work to workers when beneficial and reduce redundant renders. Batch DOM reads and writes. Check results with a performance trace.
- [ ] **F06** Paginate or virtualize long lists while preserving keyboard navigation and accessibility. Debounce searches, cancel obsolete requests and prevent stale results replacing newer ones.
- [ ] **F07** Compare server rendering, static generation and client rendering for each route. Check HTML delivery, hydration cost and time until controls actually work.
- [ ] **F08** Test slow networks, low-memory devices, long sessions and localized screens. Profile blur, shadows, animations and large dashboards on target hardware.

### Per-page audit worksheet

- [ ] **F09** Inventory every distinct route template, including signed-in and admin views. Use synthetic accounts and stable fixtures. Record the browser, Lighthouse version, hardware, viewport, throttling, cache and release.
- [ ] **F10** Run Lighthouse on mobile and desktop using a clean browser profile or Lighthouse CI. For a constrained mobile simulation, try Slow 4G and 4× CPU slowdown. Avoid stacking throttling profiles. Run at least three times per profile and compare medians and ranges.
- [ ] **F11** Use DevTools Coverage during load and key interactions. Investigate bundles with over 30% unused bytes as an example review trigger. Exercise conditional features before removing code. Check that a login page does not load dashboard charts.
- [ ] **F12** Match lab findings to field data from web-vitals or CrUX where available. Use a scripted interaction trace for filters, forms and navigation. Keep lab blocking time separate from field INP.

| Page template | Action and completion signal | Inspect first | Mobile / desktop evidence |
| --- | --- | --- | --- |
| Home | Open until main content appears | Hero image, fonts and blocking CSS | Pending |
| Search or category | Change filter until results settle | Request count, transferred bytes and render time | Pending |
| Detail | Open gallery until image is sharp | Selected image width and decode time | Pending |
| Checkout or form | Submit until confirmed | Validation, API waterfall and duplicate calls | Pending |
| Admin dashboard | Change date range until charts settle | Aggregation queries, chart scripts and rendering | Pending |

**Optional audit targets** Try a Lighthouse performance score of at least 90 per profile, field p75 FCP ≤ 1.8 s and TTFB ≤ 800 ms. Investigate regressions even if the score passes. Record URL template, run count, median, range, top finding, owner and retest link.

### Image and rendering pipeline

- [ ] **F13** Validate uploads and cap decoded dimensions before transformation. Generate widths appropriate to the layout, for example 320, 640, 1024 and 1920 pixels without upscaling. Compare AVIF and WebP with an appropriate fallback. Check detail, color and decode time on actual devices.
- [ ] **F14** For photographs, compare several lossy settings such as 75–85 on a compatible 0–100 encoder scale. Quality scales differ across codecs. Prefer lossless assets or trusted optimized SVG for sharp graphics. Limit allowed CDN transformations and include width and format in cache keys.
- [ ] **F15** Set srcset and sizes from the rendered layout. Inspect the browser's selected resource on mobile and desktop. For a confirmed hero image, test fetchpriority="high" and eager loading. For distant images, try lazy loading and asynchronous decoding. Reserve space for video and images.
- [ ] **F16** Compare tree-shaken imports with full libraries. Test critical CSS, WOFF2 subsets and font-display: swap with compatible fallback metrics. Confirm Sinhala, Tamil and other supported scripts render correctly. Try a 250–300 ms search debounce and measure typing-to-results latency.

## 3. Mobile and desktop applications

- [ ] **C01** Track cold and warm startup to usable screen, resume latency, frame time percentiles, missed frames, freezes, crash-free sessions and application-not-responding events.
- [ ] **C02** Measure peak memory, retained memory, CPU, battery drain, thermal throttling, disk reads and network bytes for a fixed journey on representative devices.
- [ ] **C03** Move blocking I/O off the UI thread. Resize images before decoding where supported. Batch background sync, bound local caches and stop unnecessary polling.
- [ ] **C04** Test offline recovery, poor connectivity and interrupted uploads. Confirm retries preserve data and produce one intended business effect.

## 4. Backend, APIs and runtime

Track request rate, active requests, queue wait, p50/p95/p99 latency, status classes, timeouts, request and response sizes, CPU time per request, allocations, garbage collection pauses, event-loop lag or thread-pool saturation. Split successful and failed latency.

- [ ] **B01** Trace a representative slow request through gateway, application, database, cache and external calls. Identify waiting versus computation before tuning.
- [ ] **B02** Return only required fields. Bound page sizes and request complexity. Use streaming for large transfers with backpressure and cleanup on disconnect.
- [ ] **B03** Batch repeated lookups. Run independent work concurrently within limits. Measure downstream concurrency and avoid creating bursts that exhaust shared pools.
- [ ] **B04** Reuse network connections and clients. Bound connection pools, waiting queues and acquisition time. Include every replica when calculating total connections.
- [ ] **B05** Set an end-to-end deadline and allocate remaining time to dependencies. Propagate cancellation. Retry transient failures only when safe, with jitter, capped attempts and a retry budget.
- [ ] **B06** Protect critical operations with bounded concurrency, tenant quotas and controlled overload responses. Degrade optional features first. Avoid returning a false success.
- [ ] **B07** Profile hot code, serialization, compression, memory allocation and garbage collection under representative traffic. Compare CPU cost against bytes saved.
- [ ] **B08** Move long-running exports, notifications and media processing to durable jobs when appropriate. Return a job identifier and expose final status. Measure the full completion time.

## 5. Database and persistence

| Area | Metrics | Investigation |
| --- | --- | --- |
| Queries | Calls/s, total execution time by normalized query, p95/p99 duration, rows examined versus returned, queries per request | Rank by total cost and tail latency. Inspect representative plans. |
| Connections | Active, idle, waiting, acquisition p95, timeouts, idle transactions | Compare application pool demand with database connection capacity |
| Concurrency | Transaction duration, lock waits, deadlocks, rollback rate | Find blocking transactions and long-held locks |
| Memory and disk | Buffer hit rate, physical reads, temporary spills, disk latency, IOPS, throughput, free space | Correlate with workload changes, large sorts and maintenance |
| Replication | Lag in time and bytes, write-log generation, replica replay rate, stale reads | Check freshness requirements before routing reads |
| Maintenance | Table and index growth, fragmentation or bloat, statistics age, backup duration, recovery time | Compare maintenance periods with user latency |

- [ ] **D01** Inspect query plans with representative data distributions. Compare estimated and actual row counts in a safe test environment. Execution-based plan tools can run statements and cause side effects.
- [ ] **D02** Build indexes for frequent filters, joins and ordering. Compare read improvement with write cost and storage. Review overlapping indexes before removing any.
- [ ] **D03** Detect N+1 queries by comparing query counts for one versus many records. Batch related reads, fetch needed columns and avoid oversized joins.
- [ ] **D04** Use stable ordering with a unique tie-breaker. Consider cursor pagination for deep result sets. Verify no duplicates or omissions under the chosen consistency model.
- [ ] **D05** Keep transactions short. Avoid external network calls while holding locks. Use consistent lock ordering and preserve required isolation and constraints.
- [ ] **D06** Reserve connections for maintenance and recovery. Sum maximum pool sizes across app instances, jobs and deployment overlap. Test peak acquisition wait.
- [ ] **D07** Test migrations, backfills and index builds on production-scale synthetic data. Limit batch size and monitor locks, log growth, replication lag and rollback time.
- [ ] **D08** For document or key-value stores, measure partition skew, hot keys, throttled operations, item sizes and read/write units. Choose keys from real access patterns.
- [ ] **D09** Add read replicas, partitioning or sharding only after measuring the limiting resource. Verify read-after-write behavior, failover and operating cost.

### Choosing a pagination strategy

| Use case | Method | Verification |
| --- | --- | --- |
| Feed or infinite scroll | Keyset cursor with a stable order and matching index | Compare first and deep pages. Test repeated sort values and concurrent edits. |
| Numbered admin pages | Offset with a bounded page size | Measure the deepest supported page and the cost of exact counts. |
| Bulk download | Snapshot or consistent export job with bounded batches | Reconcile row counts and measure peak memory and completion time. |

- [ ] **D10** Set a default and hard maximum page size. For example, request 20 items and fetch 21 to detect another page. Return 20 and build the next cursor from the last returned row. Reapply tenant and access filters on every page.
- [ ] **D11** For descending creation time and unique ID, use a matching order and seek predicate. Bind all values. Keep the sort keys non-null and stable. A cursor improves deep paging with a suitable plan but does not guarantee constant time or a consistent snapshot.

Example SQL for subsequent pages, using illustrative named parameters and a tenant scope derived from the authenticated session.

~~~sql
SELECT id, title, thumbnail_url, created_at
FROM items
WHERE tenant_id = :tenant
  AND (created_at < :last_time
       OR (created_at = :last_time AND id < :last_id))
ORDER BY created_at DESC, id DESC
LIMIT :fetch_count;
~~~

- [ ] **D12** Review the top ten queries by cumulative time and separately by tail latency. Compare joins, batched lookups and eager loading. Test an index on (tenant_id, created_at, id) for the example. Evaluate covering indexes against write and storage costs.
- [ ] **D13** Compare built-in pooling with options such as PgBouncer or ProxySQL where compatible. Check session state, prepared statements, failover and aggregate connection limits before adopting a proxy.

## 6. Caching, CDN and object storage

- [ ] **K01** Define the cache owner, key, freshness limit, invalidation event and fallback for browser, CDN, application and database caches. Keep personalized content out of shared caches unless isolation is explicitly enforced and tested.
- [ ] **K02** Use versioned static asset filenames and long immutable caching for those assets. Revalidate changeable HTML. Test both deployment and rollback with older clients.
- [ ] **K03** Measure hit rate by layer, hit and miss latency, evictions, memory use, stale responses, origin requests and transfer bytes. Check a cold cache and a cache outage.
- [ ] **K04** Coalesce identical concurrent misses, vary expiry times and refresh in the background when stale data is safe. Invalidate permission-sensitive entries promptly.
- [ ] **K05** Track upload completion rate, first-byte latency, download throughput, retries and storage cost. Evaluate resumable transfers, direct authorized uploads and precomputed thumbnails.
- [ ] **K06** Verify cache correctness after edits, logout, account switching and role removal. Price, inventory and payment decisions must use authoritative data.

## 7. Server, cloud, containers and networking

| Resource | Measurements | Warning pattern |
| --- | --- | --- |
| CPU | Per-core utilization, run queue, CPU throttling, steal time | One saturated core with low fleet average |
| Memory | Resident and working set size, available memory, swap, page faults, out-of-memory kills | Retained memory grows after repeated steady cycles |
| Disk | Read/write p95 latency, queue depth, IOPS, bandwidth, free bytes and inodes | Latency rises during log rotation, backups or spills |
| Network | Round-trip time, packet loss, retransmissions, bandwidth, connection failures, socket counts | One region or dependency diverges from others |
| Gateway | Upstream connection time, queue wait, active connections, 429/502/503/504 rates | Gateway slow while application spans stay fast |
| Compute platform | Replica count, restarts, readiness delay, cold starts, scaling lag, pending tasks | Capacity arrives after traffic peaks |
| Cost | Instance-hours, idle resources, egress, storage growth, cost per 1,000 successful requests | Faster responses with disproportionate cost growth |

- [ ] **S01** Right-size CPU, memory and worker counts from measured peaks. Compare per-instance saturation against service latency. Check container limits and host contention.
- [ ] **S02** Test autoscaling signals, minimum warm capacity, startup time and scale-down behavior. Validate graceful shutdown, connection draining and readiness during rolling releases.
- [ ] **S03** Keep frequently communicating services close where data residency and resilience permit. Evaluate connection reuse, HTTP/2 or HTTP/3 and CDN placement using regional measurements.
- [ ] **S04** Compress suitable text responses. Skip redundant compression of already compressed media. Measure CPU and bandwidth trade-offs and review sensitive responses for compression risks.
- [ ] **S05** Schedule or throttle expensive maintenance. Bound log buffering, rotate files and alert on predicted disk exhaustion. Preserve required security and audit records.
- [ ] **S06** Measure capacity during a controlled instance loss in staging. Confirm healthy instances can absorb traffic without exhausting shared database or dependency limits.

### Compression and delivery decisions

| Traffic | Starting experiment | Verify |
| --- | --- | --- |
| Static JS, CSS, HTML and SVG | Prebuild Brotli and gzip variants. Compare Brotli level 11 with faster builds. | Build time, stored bytes, transfer size and correct fallback |
| Dynamic JSON or XML | Try compression above 1 KiB and compare Brotli levels 4–5 with gzip and identity | p95, CPU per request and bytes at peak traffic |
| WebP, AVIF, MP4, ZIP and WOFF2 | Skip additional compression by default | Confirm actual byte savings before adding work |
| Large telemetry uploads | Accept gzip only on explicitly supported routes | Measure upload time, decoding CPU and rejection behavior |
| Frequent internal messages | Compare JSON with Protobuf or MessagePack, optionally using gRPC | Include encode/decode latency, compatibility and operational complexity |

- [ ] **S07** Negotiate response encoding through Accept-Encoding. Return matching Content-Encoding and use Vary: Accept-Encoding for negotiated cacheable responses. Test Brotli, gzip and identity through the real CDN. Avoid double compression.
- [ ] **S08** For compressed requests, enforce input and expanded size limits, timeouts and concurrency caps. Decode incrementally and reject unsupported encodings. Test with small fixtures and lowered limits. Confirm rejection leaves no partial write.
- [ ] **S09** Tune upstream keep-alive and connect, read and write timeouts together. Compare HTTP/2 and HTTP/3 on target networks. Keep replay-sensitive operations out of early data. Verify any instance can handle the next request after scale-out.
- [ ] **K07** For public content-hashed assets only, consider Cache-Control: public, max-age=31536000, immutable. For public data that tolerates brief staleness, test stale-while-revalidate. Confirm an update changes the asset URL and private responses never enter shared caches.
- [ ] **K08** For expensive repeated aggregates, test Redis or Memcached with explicit expiry and invalidation on write. Compare warm, cold and unavailable-cache behavior. Separate disposable result caches from sessions and rate-limit state.

### Optional capacity experiments

Use these examples as alternatives to the section 1 budgets. Pick one agreed target per workload. Record actual baseline and stop conditions first.

| Experiment | Example hypothesis | Guardrail |
| --- | --- | --- |
| Fast read API | p50/p95/p99 below 100/300/500 ms with under 0.1% failures | Count timeouts, validate response correctness and record traffic mix |
| Growth | Sustain twice baseline demand in an isolated environment | Ramp gradually within authorized resource limits and stop on breach |
| Hot transactional reads | p95 execution below 20 ms, database buffer hit rate above 95% | Analyze physical I/O and query mix. A high hit ratio alone cannot establish good performance. |
| Scaling | Investigate sustained CPU utilization above 70% | Measure queueing and scale-up time. At 70% CPU use, nominal unused CPU is 30%. Evaluate memory pressure separately from reclaimable cache. |

## 8. Queues, real-time traffic and external services

- [ ] **Q01** Track incoming jobs/s, completions/s, backlog, oldest age, retries, dead-letter count, failure rate and end-to-end duration. Verify backlog drains after a burst.
- [ ] **Q02** Separate urgent and bulk jobs. Bound worker concurrency and prefetch. Use idempotent handlers, retry limits and a recovery path for failed jobs.
- [ ] **Q03** For WebSockets or event streams, measure concurrent connections, message delivery p95/p99, reconnects, buffered bytes, dropped events and fan-out cost. Test slow consumers and reconnect recovery.
- [ ] **Q04** Track third-party latency, quota use, errors, retry volume and cost by provider. Use sandbox services or controlled substitutes. Test fallback behavior without duplicating payments or notifications.
- [ ] **Q05** For scheduled or batch workloads, track records/s, completion deadline, data freshness, partial failures, memory peak and restart time from checkpoints.

## 9. Observability and troubleshooting

- [ ] **O01** Connect frontend timings, backend spans, database calls and job processing with trace IDs. Use consistent units, synchronized clocks and monotonic timers for elapsed time.
- [ ] **O02** Record histograms with useful resolution near targets. Use bounded metric labels such as route template, method and status class. Keep raw URLs, account IDs, secrets and payloads out of metric labels.
- [ ] **O03** Measure monitoring overhead. Keep aggregate counters for all eligible traffic. Use sampled traces for diagnosis and document sampling bias.
- [ ] **O04** Build an overview dashboard for traffic, latency, errors and saturation. Add release markers, user outcomes and error-budget burn. Link each panel to a detailed component dashboard.
- [ ] **O05** Alert on user impact and sustained budget burn over short and long windows. Route actionable alerts to an owner with investigation steps. Detect missing telemetry separately.

### Where to start when performance drops

| Symptom | Check first | Evidence that supports the diagnosis |
| --- | --- | --- |
| Slow LCP, fast HTML | Image discovery, font and CSS blocking | Waterfall shows late resource start or render delay |
| Slow interaction, fast API | Main thread profile and rendering | Long tasks or layout work overlap the interaction |
| API p99 rises while p50 stays flat | Pool waits, pauses, retries and one slow replica | Slow traces cluster on a dependency or instance |
| Fast query, slow endpoint | Pool acquisition, repeated calls and serialization | Trace shows time outside query execution |
| Latency spikes at cache expiry | Simultaneous misses and origin concurrency | Origin traffic jumps at the same time as misses |
| Jobs fall behind with low worker CPU | Dependency quotas, locks and queue policy | Wait time dominates processing time |
| Performance degrades over hours | Memory, open handles, temporary files and queue age | Resources fail to return to baseline after traffic drops |

## 10. Repeatable performance tests

Use an authorized, isolated environment with synthetic data and explicit resource, cost and stop limits. Disable real payments, messages and other external side effects. Record differences from production. Avoid capacity claims based solely on a development laptop.

| Test | Workload | Evidence to collect |
| --- | --- | --- |
| T01 Baseline | Fixed journey on current build, cold and warm | Version, device, network, timings and variation |
| T02 Expected load | Typical read/write mix at normal and peak arrival rates | Achieved throughput, errors, p95/p99 and headroom |
| T03 Capacity | Increase demand in bounded steps until a predefined stop threshold | Highest sustained load meeting all targets and first bottleneck |
| T04 Spike | Brief agreed burst followed by normal traffic | Scaling delay, rejections and recovery time |
| T05 Soak | Steady traffic through relevant GC, cache and maintenance cycles | Memory trend, handles, backlog and latency drift |
| T06 Data growth | Larger tables, skewed tenants and deep pagination | Query plans, execution cost and user latency |
| T07 Dependency slowdown | Simulated slow or unavailable provider | Timeout bounds, retries, fallback and correctness |
| T08 Cache recovery | Cold start, synchronized expiry and invalidation | Origin load, staleness and isolation |
| T09 Release | Deploy and roll back during controlled traffic | Availability, cold starts, schema compatibility and recovery |
| T10 Constrained client | Lower-end hardware, slow network and long session | Responsiveness, transfer size, visual stability and memory |

### Test procedure

1. Pin build, infrastructure, dataset, traffic distribution, generator location, network profile and cache state. Define acceptance and abort conditions before running.
2. Validate one successful journey and its stored result. Confirm monitoring works. Use separate test identities for independent users.
3. Measure cold starts separately. For steady-state tests, warm up consistently and exclude only that documented interval.
4. Choose a fixed arrival rate when users arrive independently. Use a fixed virtual-user model for a bounded population. Check generator CPU, dropped iterations and actual request rate so slower responses cannot silently reduce demand.
5. Repeat comparable baseline and candidate runs. Three paired runs are a useful starting point. Extend testing when variation is high or tail samples are sparse. Retain failed runs and explain exclusions.
6. Compare absolute targets, percent changes, correctness, errors, resource use and cost. Verify that fast failures or incomplete responses did not improve apparent latency.
7. Stop if safety limits are reached. Confirm queues drain, temporary resources are released and service returns to baseline.

## 10A. Enterprise architecture performance checks

Use these checks for the architecture you actually deploy. Compare alternatives with the same user outcome, data volume, concurrency, correctness and freshness constraints. Record the results in section 11.

### APIs, web services and integration

- [ ] **E01** For OData, compare a full entity response with an authorized projection using $select, indexed $filter and a bounded $top. Cap server page size, expansion depth and query complexity. Track generated SQL, database time, response bytes and p95 latency.
- [ ] **E02** For $expand, compare one bounded expansion with a second batched request. Track related rows per parent and duplicated bytes. Check deep $skip costs and follow server-provided continuation links for large result sets.
- [ ] **E03** For SOAP/WSDL services, measure envelope size, XML parsing, validation, serialization and transport separately. Reuse compatible clients and connections. Compare equivalent REST and SOAP operations without dropping contract validation or required security.
- [ ] **E04** For a gateway or enterprise service bus (ESB), trace routing, transformation, validation and downstream waits. Compare direct and mediated flows in a controlled environment with equivalent controls. Check queue buildup and shared bottlenecks.
- [ ] **E05** For microservices, count downstream calls per journey, parallel fan-out, retry amplification and partial failures. Measure the longest dependency path. Batch chatty calls and isolate slow dependencies using bounded worker pools and circuit breakers.
- [ ] **E06** Compare synchronous completion with asynchronous acceptance. Report acceptance latency and actual business completion separately. Verify message order where required, deduplication after retries and recovery from consumer downtime.

### Data architecture and analytics

- [ ] **E07** Choose relational, document, key-value, graph or wide-column storage using representative access patterns. Compare read and write p95, index size, write amplification, storage cost and operational complexity. Include updates and deletes in the workload.
- [ ] **E08** Define consistency by operation. During a simulated network partition, record which operations fail, wait or return stale results. Measure replication lag and reconciliation time. Protect operations such as stock reservation from conflicting writes.
- [ ] **E09** For batch or MapReduce jobs, measure input bytes, records per second, shuffle volume, disk spill and slowest partition time. Compare the largest partition with the median to locate skew. Repartition or pre-aggregate and verify record totals.
- [ ] **E10** For streams, track event time to usable result, consumer lag, late or duplicate events, checkpoint duration and restart recovery. Test replay with synthetic events and compare aggregates against a known reference.

### Mobile, IoT and cloud operations

- [ ] **E11** Compare full mobile synchronization with incremental changes. Measure bytes per sync, battery use, offline queue age, conflict rate and time to consistent state after reconnect. Test edits and deletes made while offline.
- [ ] **E12** For MQTT telemetry, measure publish-to-consumer p95, messages per second, bytes per reading, duplicate rate and reconnect time. Compare delivery quality-of-service levels under the required reliability constraints. Verify business effects independently of transport acknowledgments.
- [ ] **E13** Compare edge filtering and cloud processing using the same sensor stream. Record bandwidth saved, device CPU, energy, event delay and missed events. Preserve critical alarms and validate recovery after disconnection.
- [ ] **E14** For blue-green deployments, compare both environments at equivalent load. Check temporary capacity cost, shared database connections, cache warm-up and rollback time. Confirm both versions can read the active schema before switching traffic.
- [ ] **E15** Measure delivery pipeline duration, queue wait, test retries and build-cache hit rate. Compare clean and cached builds and verify equivalent outputs. Keep required tests and security gates active.

### Worked capacity example

A queue receives 120 jobs/s while workers finish 100 jobs/s. After 60 seconds the backlog grows by 1,200 jobs. If arrivals then drop to 80 jobs/s and workers sustain 100 jobs/s, the extra backlog takes about 60 seconds to drain. This estimate assumes stable rates and no retries. If arrivals match or exceed completions, the backlog cannot drain.

| Experiment | Compare | Record before approval |
| --- | --- | --- |
| Product list | Full objects vs projected fields | Bytes, DB calls, p95 and identical visible data |
| Order processing | Direct call vs durable queue | Acceptance, final completion, duplicates and recovery |
| Offline mobile | Full vs delta sync | Transfer, battery, conflicts and final state |
| Reporting | Batch vs stream | Freshness, completeness, peak resource use and cost |

### Lecture sources

EAD materials include OData in Enterprise Applications, Microservices, Enterprise Application Integration, SOAP/WSDL, Enterprise Mobile Applications, Cloud Computing, IoT, Big Data, NoSQL and DevOps. SSD material informs the security constraints on performance changes. Numerical examples illustrate the method and are not project measurements.

## Process supervision and recovery measurements

- [ ] **OPS01** Assign one supervisor per process. For long-running services, evaluate restart on failure with a delay and a restart limit. Test a controlled exit in staging. Record restarts, time to readiness and time until a successful business request.
- [ ] **OPS02** Distinguish startup, readiness and liveness. Keep an instance out of traffic until ready. A shared database outage should not cause every instance to restart. Verify recovery when the dependency returns.
- [ ] **OPS03** Set memory, descriptor and worker limits using observed peaks. Track throttling, open descriptors, out-of-memory events and rejected work. Check the effect on p99 latency and successful throughput.
- [ ] **OPS04** Prevent overlapping jobs using a local lock on one host or a shared lease with safe ownership checks across replicas. Record last successful completion, run duration, skipped runs and missed deadlines. Send an independent alert when a heartbeat is overdue.
- [ ] **OPS05** Consider a hardware watchdog only on supported, operator-controlled hosts. Document reboot risks and recovery access. Test in an isolated maintenance environment and check for reboot loops.

Measure outage duration from the first failed synthetic business request to sustained successful responses. A restarted process alone does not prove service recovery.

[systemd service documentation](https://man7.org/linux/man-pages/man5/systemd.service.5.html)

## 11. Release decision and reporting

- [ ] **R01** On pull requests, check compressed asset budgets, representative render timings, query counts and focused benchmarks. Investigate meaningful regressions beyond measurement noise.
- [ ] **R02** Before release, run applicable tests from section 10 and attach evidence for critical journeys. Block changes that sacrifice correctness, privacy or isolation for speed.
- [ ] **R03** Roll out gradually where supported. Compare equivalent candidate and control cohorts. Define who pauses or rolls back the release and which signals trigger that action.
- [ ] **R04** Recheck field performance, dependency use and cost after sufficient real traffic. Record unavailable evidence as pending. Revisit budgets when workload or architecture changes.

### Copy this table for each release

| Journey or metric | Target | Baseline | Candidate | Change | Samples and window | Decision and evidence |
| --- | --- | --- | --- | --- | --- | --- |
| Mobile LCP p75 | ≤ 2.5 s | | | | | Pending |
| Mobile INP p75 | ≤ 200 ms | | | | | Pending |
| Mobile CLS p75 | ≤ 0.10 | | | | | Pending |
| Critical journey p95 | | | | | | Pending |
| API p95 and p99 | | | | | | Pending |
| Successful operations/s | | | | | | Pending |
| Timeout and error rate | | | | | | Pending |
| DB wait and execution | | | | | | Pending |
| Server headroom | | | | | | Pending |
| Cost per successful operation | | | | | | Pending |

**Decision record** Enter pass, fail, pending or N/A with a reason. Include the bottleneck, change made, known trade-offs, owner, next review and rollback trigger. Keep the report with the release commit.

## Tools and references

Choose tools compatible with the stack. A small project can start with browser developer tools, application timing, database query statistics and one repeatable workload.

| Task | Examples |
| --- | --- |
| Browser and field data | Chrome DevTools, Lighthouse, WebPageTest, web-vitals |
| Native profiling | Android Studio Profiler, Perfetto, Xcode Instruments |
| Metrics and tracing | OpenTelemetry, Prometheus, Grafana, Jaeger |
| Load testing | k6, Locust, Apache JMeter |
| Database diagnosis | PostgreSQL pg_stat_statements, MySQL Performance Schema, engine-specific plan viewers |
| Server profiling | Platform metrics, Linux perf, Windows Performance Recorder, runtime profilers |

- [Core Web Vitals](https://web.dev/articles/vitals) defines the browser metrics and good thresholds.
- [Google SRE monitoring guidance](https://sre.google/sre-book/monitoring-distributed-systems/) explains traffic, latency, errors and saturation.
- [OpenTelemetry HTTP metrics](https://opentelemetry.io/docs/specs/semconv/http/http-metrics/) provides common instrumentation names and units.
- [PostgreSQL monitoring statistics](https://www.postgresql.org/docs/current/monitoring-stats.html) illustrates database activity and resource measurements. Use your engine's equivalents.

This template defines a measurement process. It contains no measured results for a specific project.


