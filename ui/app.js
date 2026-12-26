/* ==========================================================================
   Smart City Transport Optimizer — Dynamic Single-Algorithm UI Engine
   Mirrors the C++17 CEP algorithms with strict per-algorithm isolation:
   selecting an algorithm renders ONLY its own explanation, working, and results.
   ========================================================================== */

(() => {
  "use strict";

  const PAKISTAN_CITIES = [
    { name: "Quetta", rx: 0, ry: 300, lat: 30.1798, lng: 66.9750 },
    { name: "Sibi", rx: 120, ry: 260, lat: 29.5448, lng: 67.8773 },
    { name: "Sukkur", rx: 220, ry: 180, lat: 27.7052, lng: 68.8574 },
    { name: "Hyderabad", rx: 180, ry: 50, lat: 25.3960, lng: 68.3578 },
    { name: "Karachi", rx: 100, ry: 0, lat: 24.8607, lng: 67.0011 },
    { name: "Gwadar", rx: -250, ry: 0, lat: 25.1264, lng: 62.3225 },
    { name: "Multan", rx: 420, ry: 310, lat: 30.1575, lng: 71.5249 },
    { name: "Lahore", rx: 620, ry: 440, lat: 31.5204, lng: 74.3587 },
    { name: "Islamabad", rx: 560, ry: 560, lat: 33.6844, lng: 73.0479 },
    { name: "Peshawar", rx: 450, ry: 600, lat: 34.0151, lng: 71.5249 },
  ];

  const PAKISTAN_ROADS = [
    [0, 1, 165],
    [1, 2, 230],
    [2, 3, 330],
    [3, 4, 165],
    [0, 5, 650],
    [5, 4, 620],
    [0, 4, 690],
    [0, 6, 590],
    [2, 6, 440],
    [6, 7, 340],
    [7, 8, 375],
    [8, 9, 185],
    [0, 8, 890],
  ];

  function nodeName(i) {
    return PAKISTAN_CITIES[i] ? `[${i}] ${PAKISTAN_CITIES[i].name}` : `Node ${i}`;
  }

  function shortNodeName(i) {
    return PAKISTAN_CITIES[i] ? PAKISTAN_CITIES[i].name : `N${i}`;
  }

  function renderRouteBanner(start, target) {
    return `<div class="route-query-banner"><span><strong>Source City:</strong> ${nodeName(start)}</span><span class="path-arrow">→</span><span><strong>Destination City:</strong> ${nodeName(target)}</span></div>`;
  }

  function generatePakistanCityGraph() {
    const n = PAKISTAN_CITIES.length;
    // Map raw (rx in [-250..620], ry in [0..600]) to 760x440 canvas (North up)
    const coords = PAKISTAN_CITIES.map((c) => ({
      x: Math.round(75 + ((c.rx - -250) / 870) * 610),
      y: Math.round(385 - (c.ry / 600) * 330),
      rx: c.rx,
      ry: c.ry,
    }));

    const adj = Array.from({ length: n }, () => []);
    for (const [u, v, km] of PAKISTAN_ROADS) {
      adj[u].push({ to: v, baseWeight: km, currentWeight: km });
      adj[v].push({ to: u, baseWeight: km, currentWeight: km });
    }

    const euclid = (u, v) => {
      const dx = coords[u].rx - coords[v].rx;
      const dy = coords[u].ry - coords[v].ry;
      return Math.hypot(dx, dy);
    };

    return { n, coords, adj, euclid, isBidirectional: true };
  }

  // Deterministic PRNG (Mulberry32) for reproducible city graphs & instances
  function createRng(seed) {
    let a = (Number(seed) || 42) >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randRange(rng, min, max) {
    return min + rng() * (max - min);
  }

  function randInt(rng, min, maxInclusive) {
    return Math.floor(rng() * (maxInclusive - min + 1)) + min;
  }

  // --------------------------------------------------------------------------
  // Shared Graph & Instance Generators (matching cpp/include/*.hpp)
  // --------------------------------------------------------------------------
  function generateCityGraph(n, seed, avgOutDegree = 3) {
    const rng = createRng(seed);
    const coords = [];
    const adj = Array.from({ length: n }, () => []);

    for (let i = 0; i < n; i++) {
      coords.push({
        x: Math.round(randRange(rng, 70, 690)),
        y: Math.round(randRange(rng, 55, 385)),
      });
    }

    const euclid = (u, v) => {
      const dx = coords[u].x - coords[v].x;
      const dy = coords[u].y - coords[v].y;
      return Math.hypot(dx, dy);
    };

    const hasEdge = (u, v) => adj[u].some((e) => e.to === v);
    const addEdge = (u, v) => {
      if (u === v || hasEdge(u, v)) return;
      const factor = randRange(rng, 1.05, 1.55);
      const w = Math.max(5, Math.round(euclid(u, v) * factor * 10) / 10);
      adj[u].push({ to: v, baseWeight: w, currentWeight: w });
    };

    // Directed cycle backbone for connectivity (0 -> 1 -> ... -> n-1 -> 0)
    for (let i = 0; i < n; i++) {
      addEdge(i, (i + 1) % n);
    }

    // Add nearby spatial roads so visual graph looks like a realistic city network
    for (let u = 0; u < n; u++) {
      const candidates = [];
      for (let v = 0; v < n; v++) {
        if (u !== v && !hasEdge(u, v)) {
          candidates.push({ v, d: euclid(u, v) });
        }
      }
      candidates.sort((a, b) => a.d - b.d);
      const extra = Math.max(1, avgOutDegree - 1);
      for (let k = 0; k < Math.min(extra + 1, candidates.length); k++) {
        if (adj[u].length < avgOutDegree && rng() < 0.8) {
          addEdge(u, candidates[k].v);
        }
      }
      if (adj[u].length < 2 && candidates.length > 0) {
        addEdge(u, candidates[0].v);
      }
    }

    return { n, coords, adj, euclid };
  }

  function generateSchedulingInstance(numVehicles, numRoutes, seed) {
    const rng = createRng(seed);
    const vehicles = [];
    for (let v = 0; v < numVehicles; v++) {
      vehicles.push({
        id: v,
        capacity: randInt(rng, 35, 65),
        startNode: v,
        available: true,
      });
    }
    const routes = [];
    for (let r = 0; r < numRoutes; r++) {
      routes.push({
        id: r,
        originNode: r,
        destNode: (r + 1) % Math.max(1, numRoutes),
        passengerDemand: randInt(rng, 12, 36),
        routeCost: Math.round(randRange(rng, 15, 95) * 10) / 10,
      });
    }
    const costMatrix = Array.from({ length: numVehicles }, (_, v) =>
      Array.from({ length: numRoutes }, (_, r) => {
        if (!vehicles[v].available || vehicles[v].capacity < routes[r].passengerDemand) {
          return Infinity;
        }
        const dispatch = Math.round(randRange(rng, 10, 90) * 10) / 10;
        return Math.round((dispatch + routes[r].routeCost) * 10) / 10;
      })
    );
    return { vehicles, routes, costMatrix };
  }

  function generateTSPInstance(n, seed) {
    const rng = createRng(seed);
    const coords = [];
    for (let i = 0; i < n; i++) {
      coords.push({
        x: Math.round(randRange(rng, 65, 695)),
        y: Math.round(randRange(rng, 50, 390)),
      });
    }
    const dist = Array.from({ length: n }, () => Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i !== j) {
          dist[i][j] =
            Math.round(Math.hypot(coords[i].x - coords[j].x, coords[i].y - coords[j].y) * 10) / 10;
        }
      }
    }
    return { n, coords, dist };
  }

  function reconstructPath(start, target, parent) {
    if (start !== target && parent[target] === -1) return [];
    const path = [];
    for (let cur = target; cur !== -1; cur = parent[cur]) {
      path.push(cur);
      if (cur === start) break;
    }
    path.reverse();
    return path.length && path[0] === start ? path : [];
  }

  function computePathCost(graph, path) {
    let cost = 0;
    for (let i = 0; i + 1 < path.length; i++) {
      const edge = graph.adj[path[i]].find((e) => e.to === path[i + 1]);
      if (edge) cost += edge.currentWeight;
    }
    return Math.round(cost * 10) / 10;
  }

  // --------------------------------------------------------------------------
  // Algorithm Definitions (Strictly Isolated Per-Algorithm Metadata & Logic)
  // --------------------------------------------------------------------------
  const ALGORITHMS = {
    dijkstra: {
      id: "dijkstra",
      module: "Pathfinding Module",
      title: "Dijkstra's Shortest-Path Algorithm",
      paradigm: "Greedy / Min-Heap",
      timeComplexity: "O((V + E) log V)",
      spaceComplexity: "O(V + E)",
      visualMode: "graph",
      explanation: {
        summary:
          "Dijkstra's Algorithm finds the exact minimum-cost path from a source intersection to a target intersection in a weighted directed road network with non-negative travel times.",
        howItWorks: [
          "Initializes dist[start] = 0 and all other distances to ∞, pushing (0, start) into a min-heap priority queue.",
          "Repeatedly extracts the unsettled intersection u with the smallest tentative distance d.",
          "Relaxes every outgoing road (u → v): if d + w(u, v) < dist[v], updates dist[v] and pushes (dist[v], v).",
          "Stops as soon as the target intersection is settled, guaranteeing optimality when all weights ≥ 0.",
        ],
        properties: [
          "Guaranteed optimal shortest path for non-negative road weights.",
          "Explores radially outward by cumulative cost without a directional heuristic.",
          "Stale heap entries (d > dist[u]) are skipped lazily.",
        ],
        formula:
          "Relaxation: if dist[u] + w(u, v) < dist[v] then\n  dist[v] = dist[u] + w(u, v);  parent[v] = u;  PQ.push((dist[v], v))",
      },
      controlsPrompt: "Select your Source City and Destination City on the Pakistan Inter-City Network (distances in km).",
      controls: [
        { key: "start", label: "Source City (From)", type: "node_select", value: 0 },
        { key: "target", label: "Destination City (To)", type: "node_select", value: 7 },
      ],
      legend: [
        { color: "#22c55e", label: "Start" },
        { color: "#38bdf8", label: "Target / Final Path" },
        { color: "#f59e0b", label: "In Priority Queue" },
        { color: "#6366f1", label: "Settled" },
      ],
      run(params) {
        const t0 = performance.now();
        const graph = generatePakistanCityGraph();
        const n = graph.n;
        const start = Math.max(0, Math.min(n - 1, Number(params.start) || 0));
        const target = Math.max(0, Math.min(n - 1, Number(params.target) || 0));

        const dist = Array(n).fill(Infinity);
        const parent = Array(n).fill(-1);
        const settled = new Set();
        const pq = [{ d: 0, u: start }];
        dist[start] = 0;

        const steps = [];
        let found = false;

        steps.push({
          title: `Init Dijkstra from Node ${start}`,
          detail: `dist[${start}] = 0.0, all others = ∞. Pushed (0.0, ${start}) to Min-Heap.`,
          current: start,
          settled: [],
          frontier: [start],
          pqSnapshot: pq.map((x) => `(${x.d.toFixed(1)}, N${x.u})`),
          distSnapshot: [...dist],
          path: [],
        });

        while (pq.length > 0) {
          pq.sort((a, b) => a.d - b.d);
          const { d, u } = pq.shift();
          if (d > dist[u]) continue;

          settled.add(u);
          if (u === target) {
            found = true;
            const path = reconstructPath(start, target, parent);
            steps.push({
              title: `Target Node ${target} Settled`,
              detail: `Popped (${d.toFixed(1)}, N${u}) from Min-Heap. Optimal cost = ${d.toFixed(1)}.`,
              current: u,
              settled: [...settled],
              frontier: pq.map((x) => x.u),
              pqSnapshot: pq.map((x) => `(${x.d.toFixed(1)}, N${x.u})`),
              distSnapshot: [...dist],
              path,
            });
            break;
          }

          const relaxations = [];
          for (const e of graph.adj[u]) {
            const nd = Math.round((d + e.currentWeight) * 10) / 10;
            if (nd < dist[e.to]) {
              dist[e.to] = nd;
              parent[e.to] = u;
              pq.push({ d: nd, u: e.to });
              relaxations.push(`N${e.to} ← ${nd.toFixed(1)}`);
            }
          }

          steps.push({
            title: `Settle Node ${u} (dist = ${d.toFixed(1)})`,
            detail: relaxations.length
              ? `Relaxed edges: ${relaxations.join(", ")}.`
              : `No outgoing edges improved neighbor distances.`,
            current: u,
            settled: [...settled],
            frontier: pq.map((x) => x.u),
            pqSnapshot: pq.slice(0, 8).map((x) => `(${x.d.toFixed(1)}, N${x.u})`),
            distSnapshot: [...dist],
            path: [],
          });
        }

        const path = found ? reconstructPath(start, target, parent) : [];
        const totalCost = found ? dist[target] : Infinity;
        const elapsedMs = Math.max(0.01, performance.now() - t0);

        return {
          graph,
          start,
          target,
          steps,
          result: {
            found,
            totalCost,
            nodesExplored: settled.size,
            path,
            dist,
            elapsedMs,
          },
        };
      },
      renderState(step) {
        const pqText = step.pqSnapshot.length ? step.pqSnapshot.join("  ") : "Empty";
        return `<div class="state-label">Min-Heap Priority Queue (dist, node)</div><div>${pqText}</div>`;
      },
      renderResults(res, data) {
        const pathChips = res.path.length
          ? res.path
              .map((node, idx) => {
                const cls = idx === 0 ? "start" : idx === res.path.length - 1 ? "target" : "";
                return `<span class="path-chip ${cls}">${nodeName(node)}</span>`;
              })
              .join('<span class="path-arrow">→</span>')
          : `<span class="pill pill-danger">No path reachable from ${nodeName(data.start)} to ${nodeName(data.target)}</span>`;

        const rows = res.dist
          .map(
            (d, i) => `
          <tr>
            <td class="mono">${nodeName(i)}</td>
            <td class="mono">${d === Infinity ? "∞" : d.toFixed(1)}</td>
            <td>${res.path.includes(i) ? '<span class="pill pill-accent">On Optimal Path</span>' : "—"}</td>
          </tr>`
          )
          .join("");

        return {
          valid: res.found,
          validText: res.found ? "Optimal Path Found" : "Unreachable",
          html: `
            ${renderRouteBanner(data.start, data.target)}
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">Total Travel Cost</div><div class="kpi-value accent">${res.found ? res.totalCost.toFixed(1) : "∞"}</div></div>
              <div class="kpi-card"><div class="kpi-label">Nodes Settled</div><div class="kpi-value">${res.nodesExplored} / ${data.graph.n}</div></div>
              <div class="kpi-card"><div class="kpi-label">Path Hops</div><div class="kpi-value">${res.path.length ? res.path.length - 1 : 0}</div></div>
              <div class="kpi-card"><div class="kpi-label">Runtime</div><div class="kpi-value success">${res.elapsedMs.toFixed(2)} ms</div></div>
            </div>
            <div class="path-chips">${pathChips}</div>
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>Intersection</th><th>Shortest Distance from ${nodeName(data.start)}</th><th>Status</th></tr></thead>
                <tbody>${rows}</tbody>
              </table>
            </div>`,
        };
      },
    },

    astar: {
      id: "astar",
      module: "Pathfinding Module",
      title: "A* Informed Heuristic Search",
      paradigm: "Informed Best-First (f = g + h)",
      timeComplexity: "O((V + E) log V) worst",
      spaceComplexity: "O(V + E)",
      visualMode: "graph",
      explanation: {
        summary:
          "A* Search accelerates shortest-path routing by combining actual traveled cost g(u) with an admissible Euclidean distance heuristic h(u) = dist(u, target) to steer exploration toward the destination.",
        howItWorks: [
          "Computes h(u) = Euclidean distance from intersection u to the target.",
          "Maintains a min-heap ordered by f(u) = g(u) + h(u).",
          "Expands the node with lowest f(u), marks it closed, and relaxes neighbors whose tentative g improves.",
          "Because road weights ≥ Euclidean distance, h(u) is admissible & consistent, guaranteeing an optimal path while exploring fewer nodes than Dijkstra.",
        ],
        properties: [
          "Admissible & consistent heuristic ensures optimality on first target pop.",
          "Significantly prunes search away from the target direction.",
          "Requires 2D coordinates for each intersection.",
        ],
        formula:
          "f(u) = g(u) + h(u),  where  h(u) = √((x_u - x_t)² + (y_u - y_t)²)",
      },
      controlsPrompt: "Select your Source City and Destination City to run A* Search with Euclidean distance heuristic h(u).",
      controls: [
        { key: "start", label: "Source City (From)", type: "node_select", value: 0 },
        { key: "target", label: "Destination City (To)", type: "node_select", value: 7 },
      ],
      legend: [
        { color: "#22c55e", label: "Start" },
        { color: "#38bdf8", label: "Target / Final Path" },
        { color: "#f59e0b", label: "Open Set (f=g+h)" },
        { color: "#6366f1", label: "Closed Set" },
      ],
      run(params) {
        const t0 = performance.now();
        const graph = generatePakistanCityGraph();
        const n = graph.n;
        const start = Math.max(0, Math.min(n - 1, Number(params.start) || 0));
        const target = Math.max(0, Math.min(n - 1, Number(params.target) || 0));

        const gScore = Array(n).fill(Infinity);
        const fScore = Array(n).fill(Infinity);
        const parent = Array(n).fill(-1);
        const closed = new Set();

        gScore[start] = 0;
        fScore[start] = Math.round(graph.euclid(start, target) * 10) / 10;
        const pq = [{ f: fScore[start], u: start }];

        const steps = [];
        let found = false;

        steps.push({
          title: `Init A* from N${start} → N${target}`,
          detail: `g(N${start}) = 0.0, h(N${start}) = ${fScore[start].toFixed(1)}, f = ${fScore[start].toFixed(1)}.`,
          current: start,
          settled: [],
          frontier: [start],
          pqSnapshot: [`(f=${fScore[start].toFixed(1)}, N${start})`],
          gScore: [...gScore],
          path: [],
        });

        while (pq.length > 0) {
          pq.sort((a, b) => a.f - b.f);
          const { f, u } = pq.shift();
          if (closed.has(u)) continue;
          closed.add(u);

          if (u === target) {
            found = true;
            const path = reconstructPath(start, target, parent);
            steps.push({
              title: `Goal N${target} Reached`,
              detail: `Popped N${target} with f = g = ${gScore[target].toFixed(1)}. Optimal path reconstructed.`,
              current: u,
              settled: [...closed],
              frontier: pq.map((x) => x.u),
              pqSnapshot: pq.slice(0, 6).map((x) => `(f=${x.f.toFixed(1)}, N${x.u})`),
              gScore: [...gScore],
              path,
            });
            break;
          }

          const updates = [];
          for (const e of graph.adj[u]) {
            if (closed.has(e.to)) continue;
            const tentG = Math.round((gScore[u] + e.currentWeight) * 10) / 10;
            if (tentG < gScore[e.to]) {
              gScore[e.to] = tentG;
              const h = Math.round(graph.euclid(e.to, target) * 10) / 10;
              const nf = Math.round((tentG + h) * 10) / 10;
              fScore[e.to] = nf;
              parent[e.to] = u;
              pq.push({ f: nf, u: e.to });
              updates.push(`N${e.to}(g=${tentG.toFixed(1)}, h=${h.toFixed(1)}, f=${nf.toFixed(1)})`);
            }
          }

          steps.push({
            title: `Expand N${u} (f = ${f.toFixed(1)})`,
            detail: updates.length ? `Updated: ${updates.join(", ")}` : "No neighbors improved.",
            current: u,
            settled: [...closed],
            frontier: pq.map((x) => x.u),
            pqSnapshot: pq.slice(0, 6).map((x) => `(f=${x.f.toFixed(1)}, N${x.u})`),
            gScore: [...gScore],
            path: [],
          });
        }

        const path = found ? reconstructPath(start, target, parent) : [];
        const totalCost = found ? gScore[target] : Infinity;
        const elapsedMs = Math.max(0.01, performance.now() - t0);

        return {
          graph,
          start,
          target,
          steps,
          result: { found, totalCost, nodesExplored: closed.size, path, gScore, fScore, elapsedMs },
        };
      },
      renderState(step) {
        const txt = step.pqSnapshot.length ? step.pqSnapshot.join("  ") : "Empty";
        return `<div class="state-label">A* Open Set Min-Heap (f = g + h)</div><div>${txt}</div>`;
      },
      renderResults(res, data) {
        const pathChips = res.path.length
          ? res.path
              .map((node, idx) => {
                const cls = idx === 0 ? "start" : idx === res.path.length - 1 ? "target" : "";
                return `<span class="path-chip ${cls}">${nodeName(node)}</span>`;
              })
              .join('<span class="path-arrow">→</span>')
          : `<span class="pill pill-danger">No path found</span>`;

        const rows = res.path
          .map((node, idx) => {
            const h = data.graph.euclid(node, data.target);
            const g = res.gScore[node];
            return `<tr>
              <td class="mono">${idx + 1}</td>
              <td class="mono">${nodeName(node)}</td>
              <td class="mono">${g.toFixed(1)}</td>
              <td class="mono">${h.toFixed(1)}</td>
              <td class="mono">${(g + h).toFixed(1)}</td>
            </tr>`;
          })
          .join("");

        return {
          valid: res.found,
          validText: res.found ? "Optimal Path Found" : "Unreachable",
          html: `
            ${renderRouteBanner(data.start, data.target)}
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">Optimal Cost g(target)</div><div class="kpi-value accent">${res.found ? res.totalCost.toFixed(1) : "∞"}</div></div>
              <div class="kpi-card"><div class="kpi-label">Nodes Closed</div><div class="kpi-value">${res.nodesExplored} / ${data.graph.n}</div></div>
              <div class="kpi-card"><div class="kpi-label">Heuristic</div><div class="kpi-value">Euclidean</div></div>
              <div class="kpi-card"><div class="kpi-label">Runtime</div><div class="kpi-value success">${res.elapsedMs.toFixed(2)} ms</div></div>
            </div>
            <div class="path-chips">${pathChips}</div>
            ${
              res.path.length
                ? `<div class="data-table-wrap"><table class="data-table">
                    <thead><tr><th>Step</th><th>Node</th><th>g(n)</th><th>h(n)</th><th>f(n)</th></tr></thead>
                    <tbody>${rows}</tbody>
                  </table></div>`
                : ""
            }`,
        };
      },
    },

    bfs: {
      id: "bfs",
      module: "Pathfinding Module",
      title: "Breadth-First Search (BFS)",
      paradigm: "Unweighted Level-Order Traversal",
      timeComplexity: "O(V + E)",
      spaceComplexity: "Θ(V)",
      visualMode: "graph",
      explanation: {
        summary:
          "Breadth-First Search explores the road network level by level using a FIFO queue, finding the path with the fewest road segments (hops), ignoring edge weights.",
        howItWorks: [
          "Marks the start intersection as visited with hop distance 0 and enqueues it.",
          "Dequeues the front intersection u and explores all unvisited outgoing neighbors v.",
          "Sets hop[v] = hop[u] + 1 and enqueues v.",
          "Note: BFS minimizes hop count, not weighted travel cost.",
        ],
        properties: [
          "Linear time O(V + E) without priority-queue overhead.",
          "Optimal for unweighted graphs or minimum-transfer routing.",
          "May return a higher-cost weighted path than Dijkstra.",
        ],
        formula: "FIFO Queue:  if !visited[v] then visited[v] = true;  hop[v] = hop[u] + 1;  Q.push(v)",
      },
      controlsPrompt: "Select your Source City and Destination City on the Pakistan Inter-City Network (distances in km).",
      controls: [
        { key: "start", label: "Source City (From)", type: "node_select", value: 0 },
        { key: "target", label: "Destination City (To)", type: "node_select", value: 7 },
      ],
      legend: [
        { color: "#22c55e", label: "Start" },
        { color: "#38bdf8", label: "Target / Hop Path" },
        { color: "#f59e0b", label: "In FIFO Queue" },
        { color: "#6366f1", label: "Visited" },
      ],
      run(params) {
        const t0 = performance.now();
        const graph = generatePakistanCityGraph();
        const n = graph.n;
        const start = Math.max(0, Math.min(n - 1, Number(params.start) || 0));
        const target = Math.max(0, Math.min(n - 1, Number(params.target) || 0));

        const visited = Array(n).fill(false);
        const hop = Array(n).fill(Infinity);
        const parent = Array(n).fill(-1);
        const queue = [start];
        const visitOrder = [];
        visited[start] = true;
        hop[start] = 0;

        const steps = [];
        let found = false;

        steps.push({
          title: `Init BFS at Node ${start}`,
          detail: `Enqueued N${start} (hop = 0).`,
          current: start,
          settled: [],
          frontier: [start],
          queueSnapshot: [`N${start}`],
          path: [],
        });

        while (queue.length > 0) {
          const u = queue.shift();
          visitOrder.push(u);

          if (u === target) {
            found = true;
            const path = reconstructPath(start, target, parent);
            steps.push({
              title: `Target N${target} Found at ${hop[target]} Hops`,
              detail: `Dequeued N${u}. Min-hop path: ${path.map((x) => "N" + x).join(" → ")}.`,
              current: u,
              settled: [...visitOrder],
              frontier: [...queue],
              queueSnapshot: queue.map((x) => `N${x}`),
              path,
            });
            break;
          }

          const enqueued = [];
          for (const e of graph.adj[u]) {
            if (!visited[e.to]) {
              visited[e.to] = true;
              hop[e.to] = hop[u] + 1;
              parent[e.to] = u;
              queue.push(e.to);
              enqueued.push(`N${e.to}(hop=${hop[e.to]})`);
            }
          }

          steps.push({
            title: `Dequeue N${u} (hop = ${hop[u]})`,
            detail: enqueued.length ? `Enqueued: ${enqueued.join(", ")}` : "All neighbors already visited.",
            current: u,
            settled: [...visitOrder],
            frontier: [...queue],
            queueSnapshot: queue.map((x) => `N${x}`),
            path: [],
          });
        }

        const path = found ? reconstructPath(start, target, parent) : [];
        const weightedCost = found ? computePathCost(graph, path) : Infinity;
        const elapsedMs = Math.max(0.01, performance.now() - t0);

        return {
          graph,
          start,
          target,
          steps,
          result: { found, hops: found ? hop[target] : Infinity, weightedCost, visitOrder, path, elapsedMs },
        };
      },
      renderState(step) {
        const txt = step.queueSnapshot.length ? step.queueSnapshot.join(" → ") : "Empty";
        return `<div class="state-label">FIFO Queue (Front → Back)</div><div>${txt}</div>`;
      },
      renderResults(res, data) {
        const pathChips = res.path.length
          ? res.path
              .map((node, idx) => {
                const cls = idx === 0 ? "start" : idx === res.path.length - 1 ? "target" : "";
                return `<span class="path-chip ${cls}">${nodeName(node)}</span>`;
              })
              .join('<span class="path-arrow">→</span>')
          : `<span class="pill pill-danger">Target unreachable</span>`;

        return {
          valid: res.found,
          validText: res.found ? "Min-Hop Path Found" : "Unreachable",
          html: `
            ${renderRouteBanner(data.start, data.target)}
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">Minimum Hops</div><div class="kpi-value accent">${res.found ? res.hops : "∞"}</div></div>
              <div class="kpi-card"><div class="kpi-label">Actual Weighted Cost</div><div class="kpi-value">${res.found ? res.weightedCost.toFixed(1) : "∞"}</div></div>
              <div class="kpi-card"><div class="kpi-label">Nodes Visited</div><div class="kpi-value">${res.visitOrder.length} / ${data.graph.n}</div></div>
              <div class="kpi-card"><div class="kpi-label">Runtime</div><div class="kpi-value success">${res.elapsedMs.toFixed(2)} ms</div></div>
            </div>
            <div class="path-chips">${pathChips}</div>
            <div class="exp-box"><div class="exp-box-title">BFS Visit Order</div><p class="mono">${res.visitOrder.map((n) => "N" + n).join(" → ")}</p></div>`,
        };
      },
    },

    dfs: {
      id: "dfs",
      module: "Pathfinding Module",
      title: "Iterative Depth-First Search (DFS)",
      paradigm: "Unweighted LIFO Traversal",
      timeComplexity: "O(V + E)",
      spaceComplexity: "O(V + E)",
      visualMode: "graph",
      explanation: {
        summary:
          "Iterative DFS explores deeply along each road corridor using an explicit LIFO stack before backtracking, avoiding call-stack overflow on large city graphs.",
        howItWorks: [
          "Pushes the start intersection onto an explicit stack.",
          "Pops the top node u; if unvisited, marks it visited and records it in the traversal order.",
          "Pushes unvisited neighbors in reverse adjacency order to match standard recursive DFS order.",
          "Note: DFS tests reachability and connectivity, and does NOT guarantee shortest paths.",
        ],
        properties: [
          "Uses an explicit std::stack (iterative) for O(V + E) safe traversal.",
          "Ideal for cycle detection, topological analysis, and connectivity checks.",
          "Path length depends on neighbor ordering, not cost or hops.",
        ],
        formula: "LIFO Stack:  u = S.pop();  if !visited[u] then visit(u);  push neighbors in reverse",
      },
      controlsPrompt: "Select your Source City and Destination City on the Pakistan Inter-City Network (distances in km).",
      controls: [
        { key: "start", label: "Source City (From)", type: "node_select", value: 0 },
        { key: "target", label: "Destination City (To)", type: "node_select", value: 7 },
      ],
      legend: [
        { color: "#22c55e", label: "Start" },
        { color: "#38bdf8", label: "Target / DFS Path" },
        { color: "#f59e0b", label: "On LIFO Stack" },
        { color: "#6366f1", label: "Visited" },
      ],
      run(params) {
        const t0 = performance.now();
        const graph = generatePakistanCityGraph();
        const n = graph.n;
        const start = Math.max(0, Math.min(n - 1, Number(params.start) || 0));
        const target = Math.max(0, Math.min(n - 1, Number(params.target) || 0));

        const visited = Array(n).fill(false);
        const parent = Array(n).fill(-1);
        const stack = [start];
        const visitOrder = [];
        const steps = [];
        let found = false;

        steps.push({
          title: `Init Iterative DFS at N${start}`,
          detail: `Pushed N${start} onto LIFO Stack.`,
          current: start,
          settled: [],
          frontier: [start],
          stackSnapshot: [`N${start}`],
          path: [],
        });

        while (stack.length > 0) {
          const u = stack.pop();
          if (visited[u]) continue;
          visited[u] = true;
          visitOrder.push(u);

          if (u === target) {
            found = true;
            const path = reconstructPath(start, target, parent);
            steps.push({
              title: `Target N${target} Reached via DFS`,
              detail: `Popped N${u}. Path discovered: ${path.map((x) => "N" + x).join(" → ")}.`,
              current: u,
              settled: [...visitOrder],
              frontier: [...stack],
              stackSnapshot: stack.slice(-8).map((x) => `N${x}`),
              path,
            });
            break;
          }

          const pushed = [];
          const nbrs = graph.adj[u];
          for (let i = nbrs.length - 1; i >= 0; i--) {
            const v = nbrs[i].to;
            if (!visited[v]) {
              if (parent[v] === -1 && v !== start) parent[v] = u;
              stack.push(v);
              pushed.push(`N${v}`);
            }
          }

          steps.push({
            title: `Visit N${u}`,
            detail: pushed.length ? `Pushed to stack: ${pushed.join(", ")}` : "Dead-end; backtracking.",
            current: u,
            settled: [...visitOrder],
            frontier: [...stack],
            stackSnapshot: stack.slice(-8).map((x) => `N${x}`),
            path: [],
          });
        }

        const path = found ? reconstructPath(start, target, parent) : [];
        const weightedCost = found ? computePathCost(graph, path) : Infinity;
        const elapsedMs = Math.max(0.01, performance.now() - t0);

        return {
          graph,
          start,
          target,
          steps,
          result: { found, weightedCost, visitOrder, path, elapsedMs },
        };
      },
      renderState(step) {
        const txt = step.stackSnapshot.length ? step.stackSnapshot.join(" | ") : "Empty";
        return `<div class="state-label">LIFO Stack (Bottom → Top)</div><div>${txt}</div>`;
      },
      renderResults(res, data) {
        const pathChips = res.path.length
          ? res.path
              .map((node, idx) => {
                const cls = idx === 0 ? "start" : idx === res.path.length - 1 ? "target" : "";
                return `<span class="path-chip ${cls}">${nodeName(node)}</span>`;
              })
              .join('<span class="path-arrow">→</span>')
          : `<span class="pill pill-danger">Target unreachable</span>`;

        return {
          valid: res.found,
          validText: res.found ? "Target Reachable" : "Unreachable",
          html: `
            ${renderRouteBanner(data.start, data.target)}
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">DFS Path Hops</div><div class="kpi-value accent">${res.path.length ? res.path.length - 1 : 0}</div></div>
              <div class="kpi-card"><div class="kpi-label">Weighted Cost (Non-Optimal)</div><div class="kpi-value">${res.found ? res.weightedCost.toFixed(1) : "∞"}</div></div>
              <div class="kpi-card"><div class="kpi-label">Nodes Visited</div><div class="kpi-value">${res.visitOrder.length} / ${data.graph.n}</div></div>
              <div class="kpi-card"><div class="kpi-label">Runtime</div><div class="kpi-value success">${res.elapsedMs.toFixed(2)} ms</div></div>
            </div>
            <div class="path-chips">${pathChips}</div>
            <div class="exp-box"><div class="exp-box-title">DFS Traversal Order</div><p class="mono">${res.visitOrder.map((n) => "N" + n).join(" → ")}</p></div>`,
        };
      },
    },

    bellman_ford: {
      id: "bellman_ford",
      module: "Dynamic Routing Module",
      title: "Bellman-Ford Dynamic Programming",
      paradigm: "Dynamic Programming (Rolling Array)",
      timeComplexity: "O(V · E) worst, Ω(V + E) best",
      spaceComplexity: "Θ(V)",
      visualMode: "graph",
      explanation: {
        summary:
          "Recalculates optimal routes under live traffic congestion or road accidents using Bellman-Ford Dynamic Programming with space-optimized 1D rolling arrays and early fixed-point termination.",
        howItWorks: [
          "Applies the selected traffic scenario (scaling affected road weights by congestion multipliers).",
          "Defines DP state dp[k][v] = minimum travel cost from start to v using at most k edges.",
          "Iterates k = 1 .. V-1 relaxing all edges; stops early when a full pass produces zero relaxations.",
          "Compares the recalculated route against the baseline (normal traffic) route.",
        ],
        properties: [
          "Handles dynamic edge-weight spikes and even negative adjustments if needed.",
          "Early termination reaches fixed point well before V-1 iterations on sparse city graphs.",
        ],
        formula: "dp[k][v] = min(dp[k-1][v],  min_{(u,v)∈E} (dp[k-1][u] + w_traffic(u, v)))",
      },
      controlsPrompt: "Select Source & Destination cities, then pick a road (FROM → TO) and Traffic Multiplier to simulate live delay/closure.",
      controls: [
        { key: "start", label: "Source City (From)", type: "node_select", value: 0 },
        { key: "target", label: "Destination City (To)", type: "node_select", value: 7 },
        { key: "blockU", label: "Congested Road FROM", type: "node_select", value: 0 },
        { key: "blockV", label: "Congested Road TO", type: "node_select", value: 6 },
        {
          key: "multiplier",
          label: "Traffic Multiplier (1.0 = Normal, 3.0 = Rush Hour, 10.0 = Closure)",
          type: "number",
          min: 1,
          max: 50,
          value: 10,
          fullWidth: true,
        },
      ],
      legend: [
        { color: "#22c55e", label: "Start" },
        { color: "#38bdf8", label: "Updated DP Route" },
        { color: "#ef4444", label: "Congested Road" },
        { color: "#6366f1", label: "Relaxed Node" },
      ],
      run(params) {
        const t0 = performance.now();
        const graph = generatePakistanCityGraph();
        const n = graph.n;
        const start = Math.max(0, Math.min(n - 1, Number(params.start) || 0));
        const target = Math.max(0, Math.min(n - 1, Number(params.target) || 0));
        const blockU = Math.max(0, Math.min(n - 1, Number(params.blockU) || 0));
        const blockV = Math.max(0, Math.min(n - 1, Number(params.blockV) || 0));
        const mult = Math.max(0.1, Number(params.multiplier) || 1.0);
        const scenario = `${shortNodeName(blockU)} ↔ ${shortNodeName(blockV)} (${mult}x)`;

        function runBF(g) {
          let prev = Array(n).fill(Infinity);
          let curr = Array(n).fill(Infinity);
          const parent = Array(n).fill(-1);
          prev[start] = 0;
          curr[start] = 0;
          const iterLogs = [];
          for (let k = 1; k <= n - 1; k++) {
            let relaxed = false;
            curr = [...prev];
            const changed = [];
            for (let u = 0; u < n; u++) {
              if (prev[u] === Infinity) continue;
              for (const e of g.adj[u]) {
                const cand = Math.round((prev[u] + e.currentWeight) * 10) / 10;
                if (cand < curr[e.to]) {
                  curr[e.to] = cand;
                  parent[e.to] = u;
                  relaxed = true;
                  changed.push(`N${e.to}=${cand.toFixed(1)}`);
                }
              }
            }
            prev = curr;
            iterLogs.push({ k, relaxed, changed, snapshot: [...prev] });
            if (!relaxed) break;
          }
          const path = prev[target] < Infinity ? reconstructPath(start, target, parent) : [];
          return { dist: prev, path, cost: prev[target], iterLogs };
        }

        const baseline = runBF(graph);

        // Apply bidirectional traffic multiplier to selected road (matching interactive_demo.cpp)
        const congestedEdges = [];
        if (mult !== 1.0 && blockU !== blockV) {
          for (const [u, v] of [[blockU, blockV], [blockV, blockU]]) {
            for (const e of graph.adj[u]) {
              if (e.to === v) {
                e.currentWeight = Math.round(e.baseWeight * mult * 10) / 10;
                congestedEdges.push(`${u}-${v}`);
              }
            }
          }
        }

        const updated = runBF(graph);
        const steps = updated.iterLogs.map((log, idx) => ({
          title: `DP Iteration k = ${log.k}${!log.relaxed ? " (Fixed Point Reached)" : ""}`,
          detail: log.relaxed
            ? `Relaxed ${log.changed.length} states: ${log.changed.slice(0, 6).join(", ")}`
            : `No edge relaxed in pass k=${log.k}. Early termination triggered.`,
          current: null,
          settled: log.snapshot.map((d, i) => (d < Infinity ? i : -1)).filter((i) => i >= 0),
          frontier: [],
          congestedEdges,
          dpSnapshot: log.snapshot,
          path: idx === updated.iterLogs.length - 1 ? updated.path : [],
        }));

        const routeChanged = JSON.stringify(baseline.path) !== JSON.stringify(updated.path);
        const elapsedMs = Math.max(0.01, performance.now() - t0);

        return {
          graph,
          start,
          target,
          steps,
          result: {
            scenario,
            baselinePath: baseline.path,
            baselineCost: baseline.cost,
            updatedPath: updated.path,
            updatedCost: updated.cost,
            routeChanged,
            iterations: updated.iterLogs.length,
            congestedEdges,
            elapsedMs,
          },
        };
      },
      renderState(step) {
        const vals = step.dpSnapshot
          .map((d, i) => `N${i}:${d === Infinity ? "∞" : d.toFixed(0)}`)
          .join("  ");
        return `<div class="state-label">Rolling DP Array dp[k][v]</div><div>${vals}</div>`;
      },
      renderResults(res, data) {
        const delta =
          res.baselineCost < Infinity && res.updatedCost < Infinity
            ? res.updatedCost - res.baselineCost
            : 0;
        const pathChips = res.updatedPath.length
          ? res.updatedPath
              .map((n, idx) => {
                const cls = idx === 0 ? "start" : idx === res.updatedPath.length - 1 ? "target" : "";
                return `<span class="path-chip ${cls}">${nodeName(n)}</span>`;
              })
              .join('<span class="path-arrow">→</span>')
          : `<span class="pill pill-danger">No path found</span>`;

        return {
          valid: res.updatedPath.length > 0,
          validText: res.routeChanged ? "Rerouted Around Congestion" : "Route Unchanged",
          html: `
            ${renderRouteBanner(data.start, data.target)}
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">Baseline Cost</div><div class="kpi-value">${res.baselineCost.toFixed(1)}</div></div>
              <div class="kpi-card"><div class="kpi-label">Traffic-Updated Cost</div><div class="kpi-value accent">${res.updatedCost.toFixed(1)}</div></div>
              <div class="kpi-card"><div class="kpi-label">Cost Delta</div><div class="kpi-value">${delta >= 0 ? "+" : ""}${delta.toFixed(1)}</div></div>
              <div class="kpi-card"><div class="kpi-label">DP Iterations</div><div class="kpi-value success">${res.iterations}</div></div>
            </div>
            <div class="path-chips">${pathChips}</div>
            <div class="exp-box">
              <div class="exp-box-title">Baseline vs Updated Route</div>
              <p class="mono">Baseline: ${res.baselinePath.map((n) => "N" + n).join(" → ")}</p>
              <p class="mono">Updated : ${res.updatedPath.map((n) => "N" + n).join(" → ")}</p>
            </div>`,
        };
      },
    },

    greedy_schedule: {
      id: "greedy_schedule",
      module: "Vehicle Scheduling Module",
      title: "Greedy Vehicle Scheduling",
      paradigm: "Greedy (Demand-Sorted)",
      timeComplexity: "Θ(R log R + R · V)",
      spaceComplexity: "Θ(V + R)",
      visualMode: "scheduling",
      explanation: {
        summary:
          "Assigns transit routes to available vehicles by sorting routes in descending order of passenger demand (hardest-to-fit first) and greedily picking the lowest-cost capacity-feasible vehicle.",
        howItWorks: [
          "Sorts all routes in descending order of passengerDemand.",
          "For each route r, scans all unused vehicles v with capacity ≥ passengerDemand[r].",
          "Selects the vehicle v minimizing dispatchCost[v][r] + routeCost[r] and marks v as used.",
          "Fast polynomial runtime, though greedy choices may occasionally miss a globally optimal matching.",
        ],
        properties: [
          "Scales effortlessly to hundreds of vehicles and routes.",
          "Respects vehicle availability and capacity constraints.",
        ],
        formula: "Sort routes by demand ↓;  for each r: v* = argmin_{unused v, cap[v]≥dem[r]} cost[v][r]",
      },
      controls: [
        { key: "vehicles", label: "Vehicles (V)", type: "number", min: 3, max: 14, value: 6 },
        { key: "routes", label: "Routes (R)", type: "number", min: 2, max: 12, value: 5 },
        { key: "seed", label: "Instance Seed", type: "number", min: 1, max: 9999, value: 42 },
      ],
      legend: [],
      run(params) {
        const t0 = performance.now();
        const V = Math.max(3, Math.min(14, Number(params.vehicles) || 6));
        const R = Math.max(2, Math.min(V, Math.min(12, Number(params.routes) || 5)));
        const seed = Number(params.seed) || 42;
        const inst = generateSchedulingInstance(V, R, seed);

        const routeOrder = Array.from({ length: R }, (_, i) => i).sort(
          (a, b) => inst.routes[b].passengerDemand - inst.routes[a].passengerDemand
        );
        const used = Array(V).fill(false);
        const vehicleForRoute = Array(R).fill(-1);
        let totalCost = 0;
        let assigned = 0;
        const steps = [];

        steps.push({
          title: "Sort Routes by Demand Descending",
          detail: `Order: ${routeOrder.map((r) => `R${r}(dem=${inst.routes[r].passengerDemand})`).join(", ")}`,
          vehicleForRoute: [...vehicleForRoute],
          activeRoute: null,
          inst,
          greedySummary: "Ready to assign hardest-to-fit routes first.",
        });

        for (const r of routeOrder) {
          let bestV = -1;
          let bestCost = Infinity;
          for (let v = 0; v < V; v++) {
            if (!used[v] && inst.costMatrix[v][r] < bestCost) {
              bestCost = inst.costMatrix[v][r];
              bestV = v;
            }
          }
          if (bestV !== -1) {
            used[bestV] = true;
            vehicleForRoute[r] = bestV;
            totalCost += bestCost;
            assigned++;
          }
          steps.push({
            title: `Process Route R${r} (Demand ${inst.routes[r].passengerDemand})`,
            detail:
              bestV !== -1
                ? `Assigned Vehicle V${bestV} (cap=${inst.vehicles[bestV].capacity}) at cost ${bestCost.toFixed(1)}.`
                : `No feasible unused vehicle available for R${r}.`,
            vehicleForRoute: [...vehicleForRoute],
            activeRoute: r,
            inst,
            greedySummary: `Assigned ${assigned}/${R} routes · Running cost: ${totalCost.toFixed(1)}`,
          });
        }

        let utilSum = 0;
        for (let r = 0; r < R; r++) {
          const v = vehicleForRoute[r];
          if (v >= 0) utilSum += inst.routes[r].passengerDemand / inst.vehicles[v].capacity;
        }
        const avgUtil = assigned > 0 ? (utilSum / assigned) * 100 : 0;
        const feasible = assigned === R;
        const elapsedMs = Math.max(0.01, performance.now() - t0);

        return {
          inst,
          steps,
          result: { feasible, totalCost, assigned, avgUtil, vehicleForRoute, elapsedMs },
        };
      },
      renderState(step) {
        return `<div class="state-label">Greedy Assignment Progress</div><div>${step.greedySummary}</div>`;
      },
      renderResults(res, data) {
        const rows = data.inst.routes
          .map((rt, r) => {
            const v = res.vehicleForRoute[r];
            const cap = v >= 0 ? data.inst.vehicles[v].capacity : "—";
            const cost = v >= 0 ? data.inst.costMatrix[v][r].toFixed(1) : "∞";
            const util = v >= 0 ? ((rt.passengerDemand / data.inst.vehicles[v].capacity) * 100).toFixed(1) + "%" : "—";
            return `<tr>
              <td class="mono">R${r}</td>
              <td class="mono">${rt.passengerDemand}</td>
              <td class="mono">${v >= 0 ? "V" + v : "Unassigned"}</td>
              <td class="mono">${cap}</td>
              <td class="mono">${util}</td>
              <td class="mono">${cost}</td>
            </tr>`;
          })
          .join("");

        return {
          valid: res.feasible,
          validText: res.feasible ? "Feasible Greedy Schedule" : "Infeasible",
          html: `
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">Total Operational Cost</div><div class="kpi-value accent">${res.feasible ? res.totalCost.toFixed(1) : "∞"}</div></div>
              <div class="kpi-card"><div class="kpi-label">Routes Assigned</div><div class="kpi-value">${res.assigned} / ${data.inst.routes.length}</div></div>
              <div class="kpi-card"><div class="kpi-label">Avg Capacity Utilization</div><div class="kpi-value">${res.avgUtil.toFixed(1)}%</div></div>
              <div class="kpi-card"><div class="kpi-label">Runtime</div><div class="kpi-value success">${res.elapsedMs.toFixed(2)} ms</div></div>
            </div>
            <div class="data-table-wrap"><table class="data-table">
              <thead><tr><th>Route</th><th>Demand</th><th>Assigned Vehicle</th><th>Capacity</th><th>Utilization</th><th>Cost</th></tr></thead>
              <tbody>${rows}</tbody>
            </table></div>`,
        };
      },
    },

    dp_schedule: {
      id: "dp_schedule",
      module: "Vehicle Scheduling Module",
      title: "Bitmask DP Vehicle Scheduling",
      paradigm: "Exact Dynamic Programming",
      timeComplexity: "Θ(R · V · 2^V)",
      spaceComplexity: "Θ(R · 2^V)",
      visualMode: "scheduling",
      explanation: {
        summary:
          "Computes the mathematically exact minimum-cost vehicle-to-route assignment using Bitmask Dynamic Programming over subsets of already-assigned vehicles.",
        howItWorks: [
          "Defines DP state dp[r][mask] = minimum cost to assign routes r .. R-1 given used-vehicle bitmask.",
          "Evaluates transitions bottom-up from r = R-1 down to 0 across all 2^V bitmasks.",
          "Stores choice[r][mask] to reconstruct the globally optimal vehicle assignment.",
          "Practical for up to V ≤ 12 in browser (C++ supports up to V ≤ 18).",
        ],
        properties: [
          "Guarantees the globally minimum total operational cost.",
          "Exponential in V (2^V states), trading runtime for exact optimality.",
        ],
        formula: "dp[r][mask] = min_{v ∉ mask, cap[v]≥dem[r]} (cost[v][r] + dp[r+1][mask | (1 << v)])",
      },
      controls: [
        { key: "vehicles", label: "Vehicles (V ≤ 10)", type: "number", min: 3, max: 10, value: 6 },
        { key: "routes", label: "Routes (R)", type: "number", min: 2, max: 10, value: 5 },
        { key: "seed", label: "Instance Seed", type: "number", min: 1, max: 9999, value: 42 },
      ],
      legend: [],
      run(params) {
        const t0 = performance.now();
        const V = Math.max(3, Math.min(10, Number(params.vehicles) || 6));
        const R = Math.max(2, Math.min(V, Number(params.routes) || 5));
        const seed = Number(params.seed) || 42;
        const inst = generateSchedulingInstance(V, R, seed);

        const numMasks = 1 << V;
        const dp = Array.from({ length: R + 1 }, () => Array(numMasks).fill(Infinity));
        const choice = Array.from({ length: R }, () => Array(numMasks).fill(-1));
        for (let m = 0; m < numMasks; m++) dp[R][m] = 0;

        let statesExplored = 0;
        const steps = [];

        for (let r = R - 1; r >= 0; r--) {
          let feasibleMasks = 0;
          for (let mask = 0; mask < numMasks; mask++) {
            statesExplored++;
            let best = Infinity;
            let bestV = -1;
            for (let v = 0; v < V; v++) {
              if (mask & (1 << v)) continue;
              const c = inst.costMatrix[v][r];
              if (c === Infinity) continue;
              const sub = dp[r + 1][mask | (1 << v)];
              if (sub < Infinity && c + sub < best) {
                best = c + sub;
                bestV = v;
              }
            }
            dp[r][mask] = best;
            choice[r][mask] = bestV;
            if (best < Infinity) feasibleMasks++;
          }
          steps.push({
            title: `Compute DP Layer r = ${r}`,
            detail: `Evaluated ${numMasks} bitmasks for Route R${r}; ${feasibleMasks} feasible states.`,
            vehicleForRoute: Array(R).fill(-1),
            activeRoute: r,
            inst,
            dpSummary: `Layer r=${r}: ${feasibleMasks}/${numMasks} feasible bitmasks · Total states: ${statesExplored}`,
          });
        }

        const vehicleForRoute = Array(R).fill(-1);
        const feasible = dp[0][0] < Infinity;
        if (feasible) {
          let mask = 0;
          for (let r = 0; r < R; r++) {
            const v = choice[r][mask];
            vehicleForRoute[r] = v;
            if (v !== -1) mask |= 1 << v;
          }
        }

        steps.push({
          title: "Reconstruct Exact Optimal Assignment",
          detail: feasible
            ? `Exact minimum cost dp[0][0] = ${dp[0][0].toFixed(1)}.`
            : "No feasible exact assignment exists.",
          vehicleForRoute: [...vehicleForRoute],
          activeRoute: null,
          inst,
          dpSummary: feasible
            ? `Optimal Cost dp[0][0] = ${dp[0][0].toFixed(1)} (${statesExplored} DP states evaluated)`
            : "Infeasible instance",
        });

        let utilSum = 0;
        let assigned = 0;
        for (let r = 0; r < R; r++) {
          const v = vehicleForRoute[r];
          if (v >= 0) {
            utilSum += inst.routes[r].passengerDemand / inst.vehicles[v].capacity;
            assigned++;
          }
        }
        const avgUtil = assigned > 0 ? (utilSum / assigned) * 100 : 0;
        const elapsedMs = Math.max(0.01, performance.now() - t0);

        return {
          inst,
          steps,
          result: { feasible, totalCost: dp[0][0], assigned, avgUtil, statesExplored, vehicleForRoute, elapsedMs },
        };
      },
      renderState(step) {
        return `<div class="state-label">Bitmask DP State Space</div><div>${step.dpSummary}</div>`;
      },
      renderResults(res, data) {
        const rows = data.inst.routes
          .map((rt, r) => {
            const v = res.vehicleForRoute[r];
            const cap = v >= 0 ? data.inst.vehicles[v].capacity : "—";
            const cost = v >= 0 ? data.inst.costMatrix[v][r].toFixed(1) : "∞";
            const util = v >= 0 ? ((rt.passengerDemand / data.inst.vehicles[v].capacity) * 100).toFixed(1) + "%" : "—";
            return `<tr>
              <td class="mono">R${r}</td>
              <td class="mono">${rt.passengerDemand}</td>
              <td class="mono">${v >= 0 ? "V" + v : "Unassigned"}</td>
              <td class="mono">${cap}</td>
              <td class="mono">${util}</td>
              <td class="mono">${cost}</td>
            </tr>`;
          })
          .join("");

        return {
          valid: res.feasible,
          validText: res.feasible ? "Exact Optimal Schedule" : "Infeasible",
          html: `
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">Exact Optimal Cost</div><div class="kpi-value accent">${res.feasible ? res.totalCost.toFixed(1) : "∞"}</div></div>
              <div class="kpi-card"><div class="kpi-label">DP States Evaluated</div><div class="kpi-value">${res.statesExplored}</div></div>
              <div class="kpi-card"><div class="kpi-label">Avg Capacity Utilization</div><div class="kpi-value">${res.avgUtil.toFixed(1)}%</div></div>
              <div class="kpi-card"><div class="kpi-label">Runtime</div><div class="kpi-value success">${res.elapsedMs.toFixed(2)} ms</div></div>
            </div>
            <div class="data-table-wrap"><table class="data-table">
              <thead><tr><th>Route</th><th>Demand</th><th>Optimal Vehicle</th><th>Capacity</th><th>Utilization</th><th>Cost</th></tr></thead>
              <tbody>${rows}</tbody>
            </table></div>`,
        };
      },
    },

    tsp_bnb: {
      id: "tsp_bnb",
      module: "Traveling Salesman (TSP) Module",
      title: "TSP Exact Branch & Bound",
      paradigm: "Branch & Bound (Exact)",
      timeComplexity: "O(N!) worst",
      spaceComplexity: "Θ(N) stack + Θ(N²)",
      visualMode: "tsp",
      explanation: {
        summary:
          "Finds the exact minimum-length Hamiltonian tour visiting every city hub once and returning to City 0 using Branch & Bound with an admissible minimum-outgoing-edge lower bound.",
        howItWorks: [
          "Precomputes minOut[i] = minimum outgoing edge from each city i for an admissible lower bound.",
          "Warm-starts the upper bound using a fast Nearest Neighbor tour.",
          "Explores partial tours ordered by edge weight ascending; prunes any branch where currCost + remainingMinSum ≥ bestCost.",
          "Updates the incumbent tour whenever a complete cycle improves bestCost.",
        ],
        properties: [
          "Guaranteed globally optimal TSP tour.",
          "Practical up to N ≈ 11 cities in-browser (C++ up to N ≈ 12).",
        ],
        formula: "Lower Bound = currCost + ∑_{unvisited i} minOut[i];  Prune if LB ≥ bestCost",
      },
      controls: [
        { key: "cities", label: "Cities (N ≤ 11)", type: "number", min: 4, max: 11, value: 8 },
        { key: "seed", label: "City Seed", type: "number", min: 1, max: 9999, value: 42 },
      ],
      legend: [
        { color: "#22c55e", label: "Depot (City 0)" },
        { color: "#38bdf8", label: "Optimal Tour" },
      ],
      run(params) {
        const t0 = performance.now();
        const n = Math.max(4, Math.min(11, Number(params.cities) || 8));
        const seed = Number(params.seed) || 42;
        const inst = generateTSPInstance(n, seed);
        const dist = inst.dist;

        const minOut = dist.map((row, i) =>
          Math.min(...row.filter((_, j) => i !== j))
        );
        const totalMinOut = minOut.reduce((a, b) => a + b, 0);

        // Warm-start with NN
        const visNN = Array(n).fill(false);
        const nnTour = [0];
        visNN[0] = true;
        let nnCost = 0;
        let cur = 0;
        for (let s = 1; s < n; s++) {
          let nxt = -1;
          let bestE = Infinity;
          for (let j = 0; j < n; j++) {
            if (!visNN[j] && dist[cur][j] < bestE) {
              bestE = dist[cur][j];
              nxt = j;
            }
          }
          visNN[nxt] = true;
          nnTour.push(nxt);
          nnCost += bestE;
          cur = nxt;
        }
        nnCost += dist[cur][0];
        nnTour.push(0);

        let bestCost = nnCost;
        let bestTour = [...nnTour];
        let nodesExplored = 0;
        let branchesPruned = 0;
        const steps = [];

        steps.push({
          title: "Warm-Start Upper Bound",
          detail: `Initial Upper Bound = ${bestCost.toFixed(1)}, Root Lower Bound = ${totalMinOut.toFixed(1)}.`,
          tour: [...bestTour],
          boundText: `UB: ${bestCost.toFixed(1)} | Root LB: ${totalMinOut.toFixed(1)} | Pruned: 0`,
        });

        const visited = Array(n).fill(false);
        visited[0] = true;
        const currPath = [0];

        function bnb(curr, depth, currCost, remSum) {
          nodesExplored++;
          if (depth === n) {
            const total = currCost + dist[curr][0];
            if (total < bestCost) {
              bestCost = total;
              bestTour = [...currPath, 0];
              steps.push({
                title: `New Optimal Incumbent (${bestCost.toFixed(1)})`,
                detail: `Tour: ${bestTour.map((c) => "C" + c).join(" → ")}`,
                tour: [...bestTour],
                boundText: `UB: ${bestCost.toFixed(1)} | Nodes: ${nodesExplored} | Pruned: ${branchesPruned}`,
              });
            }
            return;
          }
          if (currCost + remSum >= bestCost) {
            branchesPruned++;
            return;
          }
          const cands = [];
          for (let nxt = 0; nxt < n; nxt++) {
            if (!visited[nxt]) cands.push({ w: dist[curr][nxt], nxt });
          }
          cands.sort((a, b) => a.w - b.w);
          for (const { w, nxt } of cands) {
            const nextCost = currCost + w;
            const nextRem = remSum - minOut[curr];
            if (nextCost + nextRem >= bestCost) {
              branchesPruned++;
              continue;
            }
            visited[nxt] = true;
            currPath.push(nxt);
            bnb(nxt, depth + 1, nextCost, nextRem);
            currPath.pop();
            visited[nxt] = false;
          }
        }

        bnb(0, 1, 0, totalMinOut);
        steps.push({
          title: "Branch & Bound Complete",
          detail: `Explored ${nodesExplored} search nodes and pruned ${branchesPruned} branches.`,
          tour: [...bestTour],
          boundText: `Final Optimal: ${bestCost.toFixed(1)} | Nodes: ${nodesExplored} | Pruned: ${branchesPruned}`,
        });

        const elapsedMs = Math.max(0.01, performance.now() - t0);
        return {
          inst,
          steps,
          result: { totalCost: bestCost, tour: bestTour, nodesExplored, branchesPruned, elapsedMs },
        };
      },
      renderState(step) {
        return `<div class="state-label">Branch &amp; Bound Pruning State</div><div>${step.boundText}</div>`;
      },
      renderResults(res) {
        const chips = res.tour
          .map((c, idx) => `<span class="path-chip ${idx === 0 || idx === res.tour.length - 1 ? "start" : ""}">C${c}</span>`)
          .join('<span class="path-arrow">→</span>');
        return {
          valid: true,
          validText: "Exact Optimal Tour",
          html: `
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">Exact Tour Distance</div><div class="kpi-value accent">${res.totalCost.toFixed(1)}</div></div>
              <div class="kpi-card"><div class="kpi-label">Search Nodes Explored</div><div class="kpi-value">${res.nodesExplored}</div></div>
              <div class="kpi-card"><div class="kpi-label">Branches Pruned</div><div class="kpi-value">${res.branchesPruned}</div></div>
              <div class="kpi-card"><div class="kpi-label">Runtime</div><div class="kpi-value success">${res.elapsedMs.toFixed(2)} ms</div></div>
            </div>
            <div class="path-chips">${chips}</div>`,
        };
      },
    },

    tsp_nn: {
      id: "tsp_nn",
      module: "Traveling Salesman (TSP) Module",
      title: "TSP Nearest Neighbor Approximation",
      paradigm: "Greedy Heuristic",
      timeComplexity: "Θ(N²)",
      spaceComplexity: "Θ(N)",
      visualMode: "tsp",
      explanation: {
        summary:
          "Constructs a fast approximate Hamiltonian tour in quadratic time by repeatedly moving from the current city to the closest unvisited city, then returning to City 0.",
        howItWorks: [
          "Starts at Depot City 0 and marks it visited.",
          "At each step, scans all unvisited cities and picks the one with minimum Euclidean distance.",
          "After visiting all N cities, closes the loop by returning to City 0.",
          "Scales to large city counts in Θ(N²) time, trading exact optimality for speed.",
        ],
        properties: [
          "Deterministic Θ(N²) runtime.",
          "Does not guarantee a constant-factor worst-case ratio on general graphs.",
        ],
        formula: "nextCity = argmin_{j ∉ visited} dist[curr][j]",
      },
      controls: [
        { key: "cities", label: "Cities (N)", type: "number", min: 4, max: 30, value: 12 },
        { key: "seed", label: "City Seed", type: "number", min: 1, max: 9999, value: 42 },
      ],
      legend: [
        { color: "#22c55e", label: "Depot (City 0)" },
        { color: "#38bdf8", label: "Nearest Neighbor Tour" },
      ],
      run(params) {
        const t0 = performance.now();
        const n = Math.max(4, Math.min(30, Number(params.cities) || 12));
        const seed = Number(params.seed) || 42;
        const inst = generateTSPInstance(n, seed);
        const dist = inst.dist;

        const visited = Array(n).fill(false);
        const tour = [0];
        visited[0] = true;
        let curr = 0;
        let totalCost = 0;
        const steps = [
          {
            title: "Start at Depot City C0",
            detail: "Marked C0 visited. Total distance = 0.0.",
            tour: [0],
            nnText: "Current: C0 | Visited: 1/" + n + " | Cost: 0.0",
          },
        ];

        for (let step = 1; step < n; step++) {
          let nextCity = -1;
          let bestEdge = Infinity;
          for (let j = 0; j < n; j++) {
            if (!visited[j] && dist[curr][j] < bestEdge) {
              bestEdge = dist[curr][j];
              nextCity = j;
            }
          }
          visited[nextCity] = true;
          tour.push(nextCity);
          totalCost += bestEdge;
          steps.push({
            title: `Step ${step}: C${curr} → C${nextCity}`,
            detail: `Nearest unvisited city is C${nextCity} (edge = ${bestEdge.toFixed(1)}).`,
            tour: [...tour],
            nnText: `Current: C${nextCity} | Visited: ${step + 1}/${n} | Cost: ${totalCost.toFixed(1)}`,
          });
          curr = nextCity;
        }

        totalCost += dist[curr][0];
        tour.push(0);
        steps.push({
          title: `Return to Depot: C${curr} → C0`,
          detail: `Closed tour with return edge ${dist[curr][0].toFixed(1)}. Total = ${totalCost.toFixed(1)}.`,
          tour: [...tour],
          nnText: `Tour Complete | Total Distance: ${totalCost.toFixed(1)}`,
        });

        const elapsedMs = Math.max(0.01, performance.now() - t0);
        return { inst, steps, result: { totalCost, tour, elapsedMs } };
      },
      renderState(step) {
        return `<div class="state-label">Nearest Neighbor Greedy State</div><div>${step.nnText}</div>`;
      },
      renderResults(res, data) {
        const chips = res.tour
          .map((c, idx) => `<span class="path-chip ${idx === 0 || idx === res.tour.length - 1 ? "start" : ""}">C${c}</span>`)
          .join('<span class="path-arrow">→</span>');
        return {
          valid: true,
          validText: "Approximate Tour Computed",
          html: `
            <div class="kpi-grid">
              <div class="kpi-card"><div class="kpi-label">Approximate Tour Distance</div><div class="kpi-value accent">${res.totalCost.toFixed(1)}</div></div>
              <div class="kpi-card"><div class="kpi-label">Cities Visited</div><div class="kpi-value">${data.inst.n}</div></div>
              <div class="kpi-card"><div class="kpi-label">Complexity</div><div class="kpi-value">Θ(N²)</div></div>
              <div class="kpi-card"><div class="kpi-label">Runtime</div><div class="kpi-value success">${res.elapsedMs.toFixed(2)} ms</div></div>
            </div>
            <div class="path-chips">${chips}</div>`,
        };
      },
    },
  };

  // --------------------------------------------------------------------------
  // Canvas & DOM Visual Renderers
  // --------------------------------------------------------------------------
  const canvas = document.getElementById("main-canvas");
  const ctx = canvas.getContext("2d");
  const domVisual = document.getElementById("dom-visual");

  // --------------------------------------------------------------------------
  // Live OpenStreetMap Network View
  // The algorithm canvas explains the graph mechanics. This map grounds that
  // same graph in a real geographic view and follows the active route state.
  // --------------------------------------------------------------------------
  let liveMap = null;
  let mapBaseRoads = null;
  let mapRoadStatus = null;
  let mapCityMarkers = null;
  let mapRouteLayer = null;
  let userLocationMarker = null;
  let localUserLocation = null;
  const mapRouteLabel = document.getElementById("map-route-label");
  const mapRouteDetail = document.getElementById("map-route-detail");

  function cityLatLng(index) {
    const city = PAKISTAN_CITIES[index];
    return city ? [city.lat, city.lng] : null;
  }

  function networkBounds() {
    return window.L && window.L.latLngBounds(PAKISTAN_CITIES.map((city) => [city.lat, city.lng])).pad(0.16);
  }

  function mapMarkerIcon(index, start, target, current) {
    const classes = ["city-marker"];
    if (index === start) classes.push("is-start");
    if (index === target) classes.push("is-target");
    if (index === current) classes.push("is-current");
    return window.L.divIcon({
      className: "",
      html: `<span class="${classes.join(" ")}">${index}</span>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
  }

  function localMapPoint(index) {
    const city = PAKISTAN_CITIES[index];
    if (!city) return null;
    return {
      x: 82 + ((city.lng - 62) / 13) * 660,
      y: 350 - ((city.lat - 24) / 11) * 272,
    };
  }

  function localPointFromLatLng(lat, lng) {
    return { x: 82 + ((lng - 62) / 13) * 660, y: 350 - ((lat - 24) / 11) * 272 };
  }

  function renderLocalNetworkMap(data, step) {
    const mapEl = document.getElementById("live-map");
    if (!mapEl) return;
    const start = Number.isInteger(data?.start) ? data.start : 0;
    const target = Number.isInteger(data?.target) ? data.target : 7;
    const current = Number.isInteger(step?.current) ? step.current : null;
    const path = step?.path?.length ? step.path : (data?.result?.path || data?.result?.updatedPath || []);
    const congested = new Set(step?.congestedEdges || data?.result?.congestedEdges || []);
    const grid = [130, 220, 310, 400, 490, 580, 670].map((x) => `<line class="network-map-grid" x1="${x}" y1="28" x2="${x}" y2="376" />`).join("") +
      [90, 160, 230, 300].map((y) => `<line class="network-map-grid" x1="36" y1="${y}" x2="804" y2="${y}" />`).join("");
    const roads = PAKISTAN_ROADS.map(([from, to]) => {
      const a = localMapPoint(from);
      const b = localMapPoint(to);
      const affected = congested.has(`${from}-${to}`) || congested.has(`${to}-${from}`);
      return `<line class="network-map-road ${affected ? "is-congested" : ""}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" />`;
    }).join("");
    const routePoints = path.map((node) => { const p = localMapPoint(node); return `${p.x},${p.y}`; }).join(" ");
    const route = path.length > 1
      ? `<polyline class="network-map-route-glow" points="${routePoints}" /><polyline class="network-map-route" points="${routePoints}" />`
      : "";
    const cities = PAKISTAN_CITIES.map((city, index) => {
      const p = localMapPoint(index);
      const accent = index === start || index === target;
      return `<g class="network-map-node" aria-label="${city.name}, node ${index}"><title>${city.name} · Node ${index}</title>
        ${index === current ? `<circle class="network-map-current" cx="${p.x}" cy="${p.y}" r="12" />` : ""}
        <circle class="network-map-city ${index === start ? "is-start" : ""} ${index === target ? "is-target" : ""}" cx="${p.x}" cy="${p.y}" r="11" />
        <text class="network-map-number ${accent ? "on-accent" : ""}" x="${p.x}" y="${p.y + 3.5}">${index}</text>
        <text class="network-map-label" x="${p.x}" y="${p.y + 27}">${city.name}</text></g>`;
    }).join("");
    const user = localUserLocation ? (() => {
      const p = localPointFromLatLng(localUserLocation.lat, localUserLocation.lng);
      return `<circle class="network-map-user" cx="${p.x}" cy="${p.y}" r="8" /><text class="network-map-label" x="${p.x}" y="${p.y - 15}">You</text>`;
    })() : "";

    mapEl.classList.add("local-network-mode");
    mapEl.innerHTML = `<svg class="network-map-svg" viewBox="0 0 840 400" role="img" aria-label="Full Pakistan transport network map with cities and active routes">
      <defs><linearGradient id="pakistan-land" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f0fdf4"/><stop offset="100%" stop-color="#d1fae5"/></linearGradient></defs>
      <rect class="network-map-border" x="36" y="28" width="768" height="348" rx="16" />
      ${grid}
      <path class="network-map-country" d="M80 303 L115 325 L170 334 L255 351 L335 350 L391 328 L420 285 L447 242 L493 229 L531 183 L581 164 L628 145 L708 139 L746 105 L742 78 L708 50 L661 48 L617 66 L581 78 L545 78 L507 107 L456 121 L414 143 L359 145 L328 154 L304 138 L276 158 L282 194 L260 215 L207 223 L167 247 L116 265 Z" />
      <path class="network-map-province" d="M335 350 L391 328 L420 285 L447 242 L493 229 L531 183 L581 164 L628 145 L708 139 L692 187 L609 214 L541 254 L475 295 L414 337 Z" />
      <text class="network-map-caption" x="58" y="55">LIVE TRANSPORT NETWORK</text>
      <text class="network-map-caption" x="681" y="55">NORTH ↑</text>
      <text class="network-map-region" x="229" y="202">BALOCHISTAN</text>
      <text class="network-map-region" x="562" y="231">PUNJAB</text>
      <text class="network-map-region" x="419" y="328">SINDH</text>
      <text class="network-map-region" x="559" y="93">KPK</text>
      ${roads}${route}${cities}${user}
    </svg>`;

    const startName = shortNodeName(start);
    const targetName = shortNodeName(target);
    const routeCost = data?.result?.totalCost ?? data?.result?.updatedCost;
    mapRouteLabel.textContent = `${startName} → ${targetName}`;
    if (path.length > 1) {
      const costText = Number.isFinite(routeCost) ? ` · ${Number(routeCost).toFixed(0)} km network cost` : "";
      mapRouteDetail.textContent = `${path.length - 1} road segments optimized${costText}`;
    } else if (congested.size) {
      mapRouteDetail.textContent = "Traffic disruption being evaluated";
    } else {
      mapRouteDetail.textContent = "Ready to analyze the active network";
    }
  }

  function initialiseLiveMap() {
    const mapEl = document.getElementById("live-map");
    if (!mapEl || liveMap) return;
    if (!window.L) {
      // The network map is rendered locally, so institutional firewalls and
      // blocked map providers cannot break the live demo.
      liveMap = { local: true };
      renderLocalNetworkMap({ start: 0, target: 7, result: {} }, null);
      return;
    }

    liveMap = window.L.map(mapEl, { zoomControl: false, scrollWheelZoom: true, attributionControl: true });
    window.L.control.zoom({ position: "topright" }).addTo(liveMap);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(liveMap);
    liveMap.fitBounds(networkBounds());
    mapBaseRoads = window.L.layerGroup().addTo(liveMap);
    mapRoadStatus = window.L.layerGroup().addTo(liveMap);
    mapRouteLayer = window.L.layerGroup().addTo(liveMap);
    mapCityMarkers = window.L.layerGroup().addTo(liveMap);

    PAKISTAN_ROADS.forEach(([from, to]) => {
      window.L.polyline([cityLatLng(from), cityLatLng(to)], {
        color: "#94a3b8",
        weight: 2,
        opacity: 0.56,
        dashArray: "4 6",
        interactive: false,
      }).addTo(mapBaseRoads);
    });
  }

  function updateLiveMap(data, step) {
    if (liveMap?.local) {
      renderLocalNetworkMap(data, step);
      return;
    }
    if (!liveMap || !window.L) return;
    const start = Number.isInteger(data?.start) ? data.start : 0;
    const target = Number.isInteger(data?.target) ? data.target : 7;
    const current = Number.isInteger(step?.current) ? step.current : null;
    const path = step?.path?.length ? step.path : (data?.result?.path || data?.result?.updatedPath || []);
    const congested = new Set(step?.congestedEdges || data?.result?.congestedEdges || []);

    mapCityMarkers.clearLayers();
    mapRoadStatus.clearLayers();
    mapRouteLayer.clearLayers();

    PAKISTAN_CITIES.forEach((city, index) => {
      const marker = window.L.marker(cityLatLng(index), { icon: mapMarkerIcon(index, start, target, current), riseOnHover: true });
      marker.bindTooltip(`<strong>${city.name}</strong><br><span>Network node ${index}</span>`, { direction: "top", offset: [0, -10] });
      marker.addTo(mapCityMarkers);
    });

    congested.forEach((edge) => {
      const [from, to] = edge.split("-").map(Number);
      if (!cityLatLng(from) || !cityLatLng(to)) return;
      window.L.polyline([cityLatLng(from), cityLatLng(to)], {
        color: "#ef4444",
        weight: 5,
        opacity: 0.82,
        dashArray: "8 7",
      }).bindTooltip("Traffic disruption", { sticky: true }).addTo(mapRoadStatus);
    });

    if (path.length > 1) {
      window.L.polyline(path.map(cityLatLng), {
        color: "#2563eb",
        weight: 5,
        opacity: 0.9,
        lineCap: "round",
        lineJoin: "round",
      }).bindTooltip("Optimized route", { sticky: true }).addTo(mapRouteLayer);
    }

    const startName = shortNodeName(start);
    const targetName = shortNodeName(target);
    const routeCost = data?.result?.totalCost ?? data?.result?.updatedCost;
    mapRouteLabel.textContent = `${startName} → ${targetName}`;
    if (path.length > 1) {
      const costText = Number.isFinite(routeCost) ? ` · ${Number(routeCost).toFixed(0)} km network cost` : "";
      mapRouteDetail.textContent = `${path.length - 1} road segments optimized${costText}`;
    } else if (congested.size) {
      mapRouteDetail.textContent = `${congested.size / 2 || congested.size} traffic disruption${congested.size > 2 ? "s" : ""} being evaluated`;
    } else {
      mapRouteDetail.textContent = "Calculating active network route";
    }
  }

  function centerLiveMap() {
    if (liveMap?.local) {
      renderLocalNetworkMap(currentRun, currentRun?.steps?.[currentStepIdx]);
      return;
    }
    if (liveMap) liveMap.fitBounds(networkBounds(), { animate: true });
  }

  function updateLiveClock() {
    const clock = document.getElementById("live-clock");
    if (!clock) return;
    clock.textContent = new Intl.DateTimeFormat([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());
  }

  function locateOnMap() {
    if (!liveMap || !navigator.geolocation) {
      mapRouteDetail.textContent = "Location services are unavailable in this browser";
      return;
    }
    mapRouteDetail.textContent = "Requesting your location…";
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (liveMap?.local) {
          localUserLocation = { lat: position.coords.latitude, lng: position.coords.longitude };
          renderLocalNetworkMap(currentRun, currentRun?.steps?.[currentStepIdx]);
          mapRouteDetail.textContent = "Your location is shown on the local network map";
          return;
        }
        const point = [position.coords.latitude, position.coords.longitude];
        if (userLocationMarker) userLocationMarker.remove();
        userLocationMarker = window.L.marker(point, {
          icon: window.L.divIcon({ className: "", html: '<span class="user-location-marker"></span>', iconSize: [14, 14], iconAnchor: [7, 7] }),
        }).addTo(liveMap).bindTooltip("Your location", { permanent: false });
        liveMap.flyTo(point, Math.max(liveMap.getZoom(), 8));
        mapRouteDetail.textContent = "Your location is shown on the live map";
      },
      () => { mapRouteDetail.textContent = "Location access was not granted"; },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  function drawArrow(x1, y1, x2, y2, color, width, label, isCongested) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const r = 17;
    const sx = x1 + Math.cos(angle) * r;
    const sy = y1 + Math.sin(angle) * r;
    const ex = x2 - Math.cos(angle) * r;
    const ey = y2 - Math.sin(angle) * r;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    if (isCongested) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Arrowhead
    const headLen = 8;
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - headLen * Math.cos(angle - Math.PI / 6), ey - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(ex - headLen * Math.cos(angle + Math.PI / 6), ey - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();

    if (label) {
      const mx = (sx + ex) / 2 + Math.sin(angle) * 10;
      const my = (sy + ey) / 2 - Math.cos(angle) * 10;
      ctx.font = "600 10px JetBrains Mono, monospace";
      ctx.fillStyle = isCongested ? "#dc2626" : "#475569";
      ctx.textAlign = "center";
      ctx.fillText(label, mx, my);
    }
    ctx.restore();
  }

  function renderGraphCanvas(data, step) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const { graph, start, target } = data;
    const settledSet = new Set(step.settled || []);
    const frontierSet = new Set(step.frontier || []);
    const congestedSet = new Set(step.congestedEdges || []);
    const pathEdges = new Set();
    const path = step.path || [];
    for (let i = 0; i + 1 < path.length; i++) {
      pathEdges.add(`${path[i]}-${path[i + 1]}`);
    }

    // Draw edges
    for (let u = 0; u < graph.n; u++) {
      for (const e of graph.adj[u]) {
        const key = `${u}-${e.to}`;
        const onPath = pathEdges.has(key);
        const congested = congestedSet.has(key);
        const color = onPath ? "#0284c7" : congested ? "#ef4444" : "#cbd5e1";
        const width = onPath ? 3.4 : congested ? 2.6 : 1.4;
        drawArrow(
          graph.coords[u].x,
          graph.coords[u].y,
          graph.coords[e.to].x,
          graph.coords[e.to].y,
          color,
          width,
          Math.round(e.currentWeight).toString(),
          congested
        );
      }
    }

    // Draw nodes
    for (let i = 0; i < graph.n; i++) {
      const { x, y } = graph.coords[i];
      let fill = "#ffffff";
      let stroke = "#94a3b8";
      let textColor = "#0f172a";
      if (settledSet.has(i)) {
        fill = "#6366f1";
        stroke = "#4f46e5";
        textColor = "#ffffff";
      }
      if (frontierSet.has(i)) {
        fill = "#f59e0b";
        stroke = "#d97706";
        textColor = "#ffffff";
      }
      if (path.includes(i)) {
        fill = "#0284c7";
        stroke = "#0369a1";
        textColor = "#ffffff";
      }
      if (i === start) {
        fill = "#10b981";
        stroke = "#059669";
        textColor = "#ffffff";
      }
      if (i === target) {
        fill = "#0ea5e9";
        stroke = "#0284c7";
        textColor = "#ffffff";
      }
      if (i === step.current) {
        stroke = "#0f172a";
      }

      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = i === step.current ? 3 : 2;
      ctx.strokeStyle = stroke;
      ctx.stroke();

      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${i}`, x, y);

      // City name label beneath node
      const cname = shortNodeName(i);
      ctx.font = "700 11px Inter, sans-serif";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
      ctx.strokeText(cname, x, y + 25);
      ctx.fillStyle = "#0f172a";
      ctx.fillText(cname, x, y + 25);
    }
  }

  function renderTSPCanvas(data, step) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const { coords, n } = data.inst;
    const tour = step.tour || [];

    // Light grid edges
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        ctx.beginPath();
        ctx.moveTo(coords[i].x, coords[i].y);
        ctx.lineTo(coords[j].x, coords[j].y);
        ctx.stroke();
      }
    }

    // Tour edges
    for (let i = 0; i + 1 < tour.length; i++) {
      const u = tour[i];
      const v = tour[i + 1];
      drawArrow(
        coords[u].x,
        coords[u].y,
        coords[v].x,
        coords[v].y,
        "#0284c7",
        2.8,
        Math.round(data.inst.dist[u][v]).toString(),
        false
      );
    }

    // Delivery Stops
    for (let i = 0; i < n; i++) {
      const { x, y } = coords[i];
      const active = tour.includes(i);
      ctx.beginPath();
      ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? "#10b981" : active ? "#0284c7" : "#ffffff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = i === 0 ? "#059669" : "#0284c7";
      ctx.stroke();

      ctx.font = "700 11px Inter, sans-serif";
      ctx.fillStyle = i === 0 || active ? "#ffffff" : "#0f172a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`S${i}`, x, y);
    }
  }

  function renderSchedulingDom(step) {
    const { inst, vehicleForRoute, activeRoute } = step;
    const activeVehicle = activeRoute !== null && activeRoute !== undefined ? vehicleForRoute[activeRoute] : -1;
    const assignedCount = vehicleForRoute.filter((vehicle) => vehicle >= 0).length;
    const fleet = inst.vehicles
      .map((vehicle, v) => {
        const route = vehicleForRoute.findIndex((assignedVehicle) => assignedVehicle === v);
        const assigned = route >= 0;
        const active = v === activeVehicle;
        const load = assigned ? Math.round((inst.routes[route].passengerDemand / vehicle.capacity) * 100) : 0;
        return `
          <div class="fleet-card ${assigned ? "assigned" : ""} ${active ? "active" : ""}">
            <div class="fleet-card-top">
              <span class="bus-symbol" aria-hidden="true"><svg viewBox="0 0 40 40" fill="none"><rect x="8" y="6" width="24" height="25" rx="5" fill="currentColor" opacity=".92"/><path d="M13 12h14M13 18h14M13 31v3M27 31v3" stroke="white" stroke-width="2.3" stroke-linecap="round"/><circle cx="14" cy="28" r="2.2" fill="white"/><circle cx="26" cy="28" r="2.2" fill="white"/></svg></span>
              <span class="fleet-status ${assigned ? "on-route" : "standby"}">${assigned ? `Route R${route}` : "Standby"}</span>
            </div>
            <div class="fleet-name">Vehicle V${v}</div>
            <div class="fleet-capacity">Capacity <strong>${vehicle.capacity} seats</strong></div>
            <div class="fleet-load"><span style="width:${load}%"></span></div>
            <div class="fleet-load-label">${assigned ? `${inst.routes[route].passengerDemand} passengers · ${load}% used` : "Available for dispatch"}</div>
          </div>`;
      })
      .join("");
    const routes = inst.routes
      .map((rt, r) => {
        const v = vehicleForRoute[r];
        const util = v >= 0 ? Math.min(100, Math.round((rt.passengerDemand / inst.vehicles[v].capacity) * 100)) : 0;
        const activeStyle = activeRoute === r ? 'style="border-color: var(--warning);"' : "";
        return `
          <div class="sched-card ${v >= 0 ? "assigned" : ""} ${activeRoute === r ? "active" : ""}" ${activeStyle}>
            <div class="sched-card-top">
              <span>Route R${r}</span>
              <span class="pill ${v >= 0 ? "pill-accent" : ""}">${v >= 0 ? "V" + v : "Pending"}</span>
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted);">
              Demand: <strong>${rt.passengerDemand}</strong> pax<br/>
              ${v >= 0 ? `Vehicle Cap: <strong>${inst.vehicles[v].capacity}</strong> · Cost: <strong>${inst.costMatrix[v][r].toFixed(1)}</strong>` : "Awaiting assignment"}
            </div>
            <div class="util-bar"><div class="util-fill" style="width:${util}%"></div></div>
          </div>`;
      })
      .join("");
    domVisual.innerHTML = `
      <div class="scheduling-board">
        <div class="schedule-summary"><span class="schedule-summary-icon">↗</span><span><strong>Fleet Dispatch Board</strong><small>${assignedCount} of ${inst.routes.length} routes assigned · follow the highlighted vehicle and route</small></span></div>
        <div class="fleet-section-title"><span>Vehicle Fleet</span><small>${inst.vehicles.length} available vehicles</small></div>
        <div class="fleet-grid">${fleet}</div>
        <div class="fleet-section-title routes-title"><span>Service Routes</span><small>Demand and selected assignment</small></div>
        <div class="sched-grid">${routes}</div>
      </div>`;
  }

  // --------------------------------------------------------------------------
  // UI Controller (Strict Single-Algorithm State Management)
  // --------------------------------------------------------------------------
  let currentAlgoId = "dijkstra";
  let currentRun = null;
  let currentStepIdx = 0;
  let playTimer = null;

  const els = {
    nav: document.getElementById("algo-nav"),
    module: document.getElementById("algo-module"),
    title: document.getElementById("algo-title"),
    badges: document.getElementById("algo-badges"),
    paradigm: document.getElementById("algo-paradigm"),
    explanation: document.getElementById("algo-explanation"),
    controls: document.getElementById("algo-controls"),
    status: document.getElementById("algo-status"),
    legend: document.getElementById("visual-legend"),
    stepCounter: document.getElementById("step-counter"),
    stateBox: document.getElementById("state-box"),
    traceLog: document.getElementById("trace-log"),
    resultsTitle: document.getElementById("results-title"),
    resultsValidity: document.getElementById("results-validity"),
    resultsContainer: document.getElementById("results-container"),
    btnRun: document.getElementById("btn-run"),
    btnStep: document.getElementById("btn-step"),
    btnPlay: document.getElementById("btn-play"),
    btnReset: document.getElementById("btn-reset"),
    heroAlgorithm: document.getElementById("hero-algorithm"),
    themeToggle: document.getElementById("theme-toggle"),
    themeIcon: document.getElementById("theme-icon"),
    themeLabel: document.getElementById("theme-label"),
  };

  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.body.classList.toggle("dark-theme", isDark);
    els.themeIcon.textContent = isDark ? "☀" : "☾";
    els.themeLabel.textContent = isDark ? "Light" : "Night";
    try { localStorage.setItem("smartcity-theme", theme); } catch (_) { /* Storage is optional. */ }
  }

  function stopAutoPlay() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
      els.btnPlay.textContent = "Auto Play";
    }
  }

  function readControlParams(algo) {
    const params = {};
    for (const c of algo.controls) {
      const input = document.getElementById(`ctrl-${c.key}`);
      params[c.key] = input ? input.value : c.value;
    }
    return params;
  }

  function renderAlgorithmHeaderAndExplanation(algo) {
    els.module.textContent = algo.module;
    els.title.textContent = algo.title;
    els.heroAlgorithm.textContent = algo.title.replace("Shortest-Path ", "").replace("Exact ", "");
    els.paradigm.textContent = algo.paradigm;
    els.badges.innerHTML = `
      <div class="complexity-badge">Time:<strong>${algo.timeComplexity}</strong></div>
      <div class="complexity-badge">Space:<strong>${algo.spaceComplexity}</strong></div>
    `;

    const firstDecision = algo.explanation.howItWorks[0];

    els.explanation.innerHTML = `
      <p class="exp-summary">${algo.explanation.summary}</p>
      <div class="simple-explanation"><span>How it starts</span><p>${firstDecision}</p></div>
    `;
  }

  function buildNodeOptions(count, selectedVal) {
    const safeSelected = Math.max(0, Math.min(count - 1, Number(selectedVal) || 0));
    return Array.from({ length: count }, (_, i) => {
      const sel = i === safeSelected ? "selected" : "";
      return `<option value="${i}" ${sel}>${nodeName(i)}</option>`;
    }).join("");
  }

  function renderAlgorithmControls(algo) {
    const nodeCtrl = algo.controls.find((c) => c.key === "nodes");
    const nodeCount = nodeCtrl ? Number(nodeCtrl.value) || 10 : 10;

    const promptHtml = algo.controlsPrompt
      ? `<div class="controls-prompt full-width">${algo.controlsPrompt}</div>`
      : "";

    const fieldsHtml = algo.controls
      .map((c) => {
        const cls = c.fullWidth ? "field full-width" : "field";
        if (c.type === "node_select") {
          return `<div class="${cls}"><label for="ctrl-${c.key}">${c.label}</label><select id="ctrl-${c.key}">${buildNodeOptions(nodeCount, c.value)}</select></div>`;
        }
        if (c.type === "select") {
          const opts = c.options
            .map((o) => `<option value="${o.value}" ${o.value === c.value ? "selected" : ""}>${o.label}</option>`)
            .join("");
          return `<div class="${cls}"><label for="ctrl-${c.key}">${c.label}</label><select id="ctrl-${c.key}">${opts}</select></div>`;
        }
        return `<div class="${cls}"><label for="ctrl-${c.key}">${c.label}</label><input id="ctrl-${c.key}" type="number" min="${c.min}" max="${c.max}" value="${c.value}" /></div>`;
      })
      .join("");

    els.controls.innerHTML = promptHtml + fieldsHtml;

    // Sync From/To node dropdowns when Intersections (V) changes, and auto-run on any change
    const nodesInput = document.getElementById("ctrl-nodes");
    if (nodesInput) {
      nodesInput.addEventListener("change", () => {
        const n = Math.max(5, Math.min(20, Number(nodesInput.value) || 10));
        ["start", "target"].forEach((k) => {
          const sel = document.getElementById(`ctrl-${k}`);
          if (sel) sel.innerHTML = buildNodeOptions(n, sel.value);
        });
      });
    }

    els.controls.querySelectorAll("input, select").forEach((el) => {
      el.addEventListener("change", () => executeSelectedAlgorithm(true));
    });

    els.legend.innerHTML = algo.legend
      .map(
        (l) =>
          `<span class="legend-item"><span class="legend-swatch" style="background:${l.color}"></span>${l.label}</span>`
      )
      .join("");
  }

  function renderStep(stepIdx) {
    if (!currentRun || !currentRun.steps.length) return;
    const algo = ALGORITHMS[currentAlgoId];
    currentStepIdx = Math.max(0, Math.min(currentRun.steps.length - 1, stepIdx));
    const step = currentRun.steps[currentStepIdx];

    els.stepCounter.textContent = `Step ${currentStepIdx + 1} / ${currentRun.steps.length}`;
    els.stateBox.innerHTML = algo.renderState(step);

    if (algo.visualMode === "graph") {
      canvas.classList.remove("hidden");
      domVisual.classList.add("hidden");
      renderGraphCanvas(currentRun, step);
    } else if (algo.visualMode === "tsp") {
      canvas.classList.remove("hidden");
      domVisual.classList.add("hidden");
      renderTSPCanvas(currentRun, step);
    } else {
      canvas.classList.add("hidden");
      domVisual.classList.remove("hidden");
      renderSchedulingDom(step);
    }

    updateLiveMap(currentRun, step);

    Array.from(els.traceLog.children).forEach((el, i) => {
      el.classList.toggle("active", i === currentStepIdx);
    });
    const activeEl = els.traceLog.children[currentStepIdx];
    if (activeEl) activeEl.scrollIntoView({ block: "nearest" });
  }

  function executeSelectedAlgorithm(jumpToEnd = true) {
    stopAutoPlay();
    const algo = ALGORITHMS[currentAlgoId];
    const params = readControlParams(algo);
    currentRun = algo.run(params);

    els.traceLog.innerHTML = currentRun.steps
      .map(
        (s, i) =>
          `<div class="trace-item" data-step="${i}"><strong>[${i + 1}]</strong> ${s.title}<div style="margin-top:2px;font-size:0.76rem;color:var(--text-dim)">${s.detail}</div></div>`
      )
      .join("");

    Array.from(els.traceLog.children).forEach((el) => {
      el.addEventListener("click", () => {
        stopAutoPlay();
        renderStep(Number(el.dataset.step));
      });
    });

    const renderedRes = algo.renderResults(currentRun.result, currentRun);
    els.resultsTitle.textContent = `${algo.title} — Results`;
    els.resultsValidity.textContent = renderedRes.validText;
    els.resultsValidity.className = `pill ${renderedRes.valid ? "pill-success" : "pill-danger"}`;
    els.resultsContainer.innerHTML = renderedRes.html;
    els.status.textContent = "Executed";

    renderStep(jumpToEnd ? currentRun.steps.length - 1 : 0);
  }

  function selectAlgorithm(algoId) {
    if (!ALGORITHMS[algoId]) return;
    stopAutoPlay();
    currentAlgoId = algoId;
    const algo = ALGORITHMS[algoId];

    document.querySelectorAll(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.algo === algoId);
    });

    renderAlgorithmHeaderAndExplanation(algo);
    renderAlgorithmControls(algo);
    executeSelectedAlgorithm(true);
  }

  // Event Bindings
  els.nav.addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-btn");
    if (btn && btn.dataset.algo) {
      selectAlgorithm(btn.dataset.algo);
    }
  });

  els.btnRun.addEventListener("click", () => executeSelectedAlgorithm(true));
  els.btnReset.addEventListener("click", () => executeSelectedAlgorithm(false));
  els.btnStep.addEventListener("click", () => {
    stopAutoPlay();
    if (!currentRun) return;
    const next = currentStepIdx + 1 < currentRun.steps.length ? currentStepIdx + 1 : 0;
    renderStep(next);
  });

  els.btnPlay.addEventListener("click", () => {
    if (playTimer) {
      stopAutoPlay();
      return;
    }
    if (!currentRun) return;
    if (currentStepIdx >= currentRun.steps.length - 1) {
      renderStep(0);
    }
    els.btnPlay.textContent = "Pause";
    playTimer = setInterval(() => {
      if (currentStepIdx + 1 >= currentRun.steps.length) {
        stopAutoPlay();
      } else {
        renderStep(currentStepIdx + 1);
      }
    }, 650);
  });

  document.getElementById("btn-center-map").addEventListener("click", centerLiveMap);
  document.getElementById("btn-locate").addEventListener("click", locateOnMap);
  els.themeToggle.addEventListener("click", () => applyTheme(document.body.classList.contains("dark-theme") ? "light" : "dark"));

  // Initialize with Dijkstra's Algorithm selected
  try { applyTheme(localStorage.getItem("smartcity-theme") || "light"); } catch (_) { applyTheme("light"); }
  updateLiveClock();
  setInterval(updateLiveClock, 1000);
  initialiseLiveMap();
  selectAlgorithm("dijkstra");
})();
