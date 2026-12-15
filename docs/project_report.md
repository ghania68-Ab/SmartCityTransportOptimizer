# Smart City Transportation Optimizer: A Multi-Algorithm Approach to Traffic Routing and Resource Allocation

**Complex Engineering Problem (CEP) — Final Academic Report**  
**Course:** Design and Analysis of Algorithms (DAA)  
**Authors:** Ghania Jawed (62745), Samia Shahzad (64248), Aysha Khan  

---

## Abstract

Urban road networks face persistent congestion, suboptimal route selection, and inefficient public transit dispatch. This Complex Engineering Project designs, implements, proves, and evaluates a **Smart City Transportation Optimizer** in C++17 with Python-based analytical visualization. The city road network is modeled as a weighted, directed graph with two-dimensional intersection coordinates. Four core algorithmic modules are integrated: (1) **Pathfinding** comparing Breadth-First Search (BFS), iterative Depth-First Search (DFS), Dijkstra's Algorithm, and A\* Search with an admissible Euclidean heuristic; (2) **Dynamic Traffic Routing** using space-optimized Bellman-Ford Dynamic Programming to recalculate optimal routes across congestion, accident, and recovery scenarios; (3) **Vehicle Scheduling and Resource Allocation** comparing a demand-sorted Greedy heuristic against exact Bitmask Dynamic Programming under capacity and availability constraints; and (4) **Traveling Salesman Problem (TSP)** comparing exact Branch and Bound with Nearest Neighbor approximation. Formal asymptotic complexity derivations ($O, \Theta, \Omega$), correctness proofs via loop invariants and induction, and an automated unit-test and benchmarking framework are presented.

---

## 1. Introduction

Modern smart cities rely on intelligent transportation systems (ITS) to minimize travel times, adapt to real-time incidents, allocate public transit fleets, and plan multi-stop delivery tours. Each of these operational challenges maps naturally to a distinct class of combinatorial optimization problems studied in Design and Analysis of Algorithms (DAA):

- **Single-pair and single-source shortest paths** on sparse directed graphs (Graph Traversal, Greedy, Heuristic Search).
- **Dynamic route recomputation** under changing edge weights (Dynamic Programming).
- **Bipartite resource-to-task assignment** under capacity constraints (Greedy vs. Exact Dynamic Programming).
- **Minimum-cost Hamiltonian cycles** (NP-hard optimization via Branch & Bound vs. polynomial-time Approximation).

Rather than treating these algorithms in isolation, this project unifies them over a consistent C++17 data model and evaluates their theoretical versus practical trade-offs.

---

## 2. Problem Statement

Given a city road network of $V$ intersections and $E$ directed road segments with non-negative, time-varying travel costs, plus a fleet of $V_f$ transit vehicles and $R$ passenger routes, and a set of $N$ delivery stops:

1. Compute shortest paths and compare unweighted traversal (BFS, DFS) against weighted optimal search (Dijkstra, A\*).
2. Recalculate optimal routes dynamically when traffic incidents alter road travel costs, and quantify route changes.
3. Assign vehicles to routes satisfying passenger demand and vehicle availability constraints while minimizing total operational cost.
4. Compute exact and approximate closed delivery tours (TSP) and quantify the optimality-versus-runtime trade-off.

---

## 3. Project Objectives

1. **Consistent Graph Modeling**: Represent intersections, directed roads, base/dynamic weights, and 2D coordinates in a reusable `Graph` class (`cpp/include/graph.hpp`).
2. **Algorithmic Breadth & Correctness**: Implement BFS, DFS, Dijkstra, A\*, Bellman-Ford DP, Greedy & Bitmask DP scheduling, and Branch & Bound & Nearest Neighbor TSP without placeholder logic.
3. **Mathematical Rigor**: Derive exact time and space complexities from the implemented data structures and prove correctness using loop invariants and inductive recurrences.
4. **Empirical Evaluation & Testing**: Validate edge cases (empty, single-node, disconnected graphs, negative weight rejection, known-optimal TSP/scheduling instances) and provide a reproducible high-resolution benchmarking and plotting pipeline.

---

## 4. Problem Formulation

Let $G = (V, E, w, c)$ be a directed weighted graph where:
- $V = \{0, 1, \dots, n - 1\}$ is the set of road intersections.
- $E \subseteq V \times V$ is the set of directed road segments.
- $w_{\text{base}}(u, v) \ge 0$ is the free-flow travel cost, and $w_t(u, v) = \alpha_t(u, v) \cdot w_{\text{base}}(u, v)$ is the dynamic travel cost under traffic scenario $t$ ($\alpha_t \ge 0.1$).
- $c(u) = (x_u, y_u) \in \mathbb{R}^2$ gives the spatial coordinates of intersection $u$, with $w_{\text{base}}(u, v) \ge \|c(u) - c(v)\|_2$ in synthetic city instances.

**Objective 1 (Shortest Path):** Find a directed path $P = (v_0, v_1, \dots, v_k)$ from $s$ to $t$ minimizing $\sum_{i=0}^{k-1} w_t(v_i, v_{i+1})$.  
**Objective 2 (Vehicle Scheduling):** Given vehicles $v \in \{0, \dots, V_f-1\}$ with capacity $\text{cap}_v$ and availability $a_v \in \{0, 1\}$, and routes $r \in \{0, \dots, R-1\}$ with demand $d_r$, find an injective assignment $\pi: \{0, \dots, R-1\} \to \{0, \dots, V_f-1\}$ minimizing $\sum_{r=0}^{R-1} \text{cost}[\pi(r)][r]$ subject to $a_{\pi(r)} = 1$ and $\text{cap}_{\pi(r)} \ge d_r$.  
**Objective 3 (TSP):** Given an $N \times N$ non-negative cost matrix $D$, find a permutation $\sigma$ of $\{0, \dots, N-1\}$ with $\sigma(0) = 0$ minimizing $D[\sigma(N-1)][0] + \sum_{i=0}^{N-2} D[\sigma(i)][\sigma(i+1)]$.

---

## 5. City Graph Representation

The `Graph` class (`cpp/include/graph.hpp`) uses an **adjacency list** `std::vector<std::vector<Edge>> adj_` paired with `std::vector<NodeCoord> coords_`. Each `Edge` stores `{to, baseWeight, currentWeight}`.

- **Why Adjacency List?** Urban road networks are sparse ($E = O(V)$ with average out-degree $3$–$4$). An adjacency list requires $\Theta(V + E)$ memory compared to $\Theta(V^2)$ for an adjacency matrix, enabling efficient graph traversal and priority-queue shortest-path search on networks of $V \ge 1000$ intersections.
- **Input Flexibility:** Graphs can be constructed programmatically, loaded from edge CSV files (`loadFromEdgeCSV`), or generated reproducibly (`generateRandomCity(n, avgOutDegree, seed)`).

---

## 6. System Architecture

The codebase separates core algorithmic headers (`cpp/include/`), standalone & integrated executables (`cpp/src/`), automated tests (`tests/test_all.cpp`), and Python visualization (`python/`):

1. `cpp/include/graph.hpp` — Core graph data structure, validation, CSV I/O, and reproducible city generator.
2. `cpp/include/pathfinding.hpp` — `bfsPath`, `dfsPath`, `dijkstraPath`, `astarPath`, and `reconstructPath`.
3. `cpp/include/dynamic_routing.hpp` — `dpDynamicRecalculate`, `applyTrafficScenario`, and `simulateDynamicTraffic`.
4. `cpp/include/scheduling.hpp` — `SchedulingInstance`, `greedySchedule`, and `dpSchedule`.
5. `cpp/include/tsp.hpp` — `tspBranchAndBound`, `tspNearestNeighbor`, and `computeApproximationGapPercent`.
6. `cpp/src/main.cpp` & `cpp/src/benchmark.cpp` — End-to-end optimizer demonstration and multi-trial `std::chrono::high_resolution_clock` benchmark harness.
7. `python/plot_results.py`, `python/plot_vehicle_scheduling.py`, `python/performance_analysis.py` — Headless `matplotlib` / `pandas` chart generators.

---

## 7. Algorithm Design

### 7.1 Pathfinding Algorithms
- **BFS (`bfsPath`)**: FIFO queue exploration; computes minimum-hop paths and records weighted cost along the hop-optimal path for comparison.
- **DFS (`dfsPath`)**: Iterative explicit-stack traversal (preventing call-stack overflow on large graphs) with reverse-neighbor pushing to preserve canonical visit order.
- **Dijkstra (`dijkstraPath`)**: Binary min-heap (`std::priority_queue`) with lazy deletion and non-negative weight guards.
- **A\* (`astarPath`)**: Binary min-heap keyed on $f(u) = g(u) + h(u)$ with Euclidean distance $h(u) = \sqrt{(x_u - x_t)^2 + (y_u - y_t)^2}$ and a `closed` set.

### 7.2 Dynamic Traffic Routing
`dpDynamicRecalculate` implements **Bellman-Ford Dynamic Programming** with space-optimized 1D rolling arrays (`prevDp`, `currDp`) and early termination when an iteration yields no relaxation. Traffic scenarios (`Baseline_FreeFlow`, `Morning_Rush_Hour`, `Accident_RoadClosure`, `Traffic_Recovery`) scale affected edge weights and compare the previous optimal route against the recalculated route.

### 7.3 Vehicle Scheduling
- **Greedy (`greedySchedule`)**: Sorts routes by `passengerDemand` descending (most constrained first) and assigns each route to the minimum-cost available, capacity-sufficient vehicle.
- **Exact Bitmask DP (`dpSchedule`)**: Evaluates `dp[r][mask]` (minimum cost to assign routes $r \dots R-1$ given used-vehicle bitmask `mask`) and stores `choice[r][mask]` to reconstruct the globally optimal vehicle-to-route mapping.

### 7.4 Traveling Salesman Problem (TSP)
- **Exact (`tspBranchAndBound`)**: Warm-started with Nearest Neighbor to obtain an initial upper bound, then performs depth-first branch-and-bound pruning any partial tour whose lower bound $\text{currCost} + \text{remainingMinSum} \ge \text{bestCost}$.
- **Approximate (`tspNearestNeighbor`)**: Greedily selects the nearest unvisited city at each step and returns to city `0`.

---

## 8. Algorithm Pseudocode

### 8.1 A\* Search
```text
Algorithm AStar(G, start, target):
  dist[0..n-1] <- INF; parent[0..n-1] <- -1; closed[0..n-1] <- false
  dist[start] <- 0
  PQ.push((h(start, target), start))
  while PQ is not empty:
    (f, u) <- PQ.pop()
    if closed[u]: continue
    closed[u] <- true
    if u == target: return reconstructPath(start, target, parent), dist[target]
    for each edge (u, v, w) in G.neighbors(u):
      if closed[v] or w < 0: continue
      tentativeG <- dist[u] + w
      if tentativeG < dist[v]:
        dist[v] <- tentativeG
        parent[v] <- u
        PQ.push((tentativeG + h(v, target), v))
  return NOT_FOUND
```

### 8.2 Bellman-Ford Dynamic Programming (Dynamic Routing)
```text
Algorithm DPDynamicRecalculate(G, start, target):
  prevDp[0..n-1] <- INF; prevDp[start] <- 0; parent[0..n-1] <- -1
  for k <- 1 to n - 1:
    relaxed <- false
    currDp <- prevDp
    for u <- 0 to n - 1:
      if prevDp[u] == INF: continue
      for each edge (u, v, w_curr) in G.neighbors(u):
        if prevDp[u] + w_curr < currDp[v]:
          currDp[v] <- prevDp[u] + w_curr
          parent[v] <- u
          relaxed <- true
    prevDp <- currDp
    if not relaxed: break
  return reconstructPath(start, target, parent), prevDp[target]
```

### 8.3 Bitmask DP Vehicle Scheduling
```text
Algorithm DPSchedule(vehicles[0..V-1], routes[0..R-1], cost):
  dp[R][0..2^V - 1] <- 0
  for r <- R - 1 down to 0:
    for mask <- 0 to 2^V - 1:
      dp[r][mask] <- INF; choice[r][mask] <- -1
      for v <- 0 to V - 1:
        if (mask & (1 << v)) == 0 and cost[v][r] < INF:
          cand <- cost[v][r] + dp[r+1][mask | (1 << v)]
          if cand < dp[r][mask]:
            dp[r][mask] <- cand; choice[r][mask] <- v
  reconstruct vehicleForRoute[0..R-1] using choice table
```

### 8.4 TSP Branch and Bound
```text
Algorithm TSPBranchAndBound(D[0..N-1][0..N-1]):
  for i <- 0 to N - 1: minOut[i] <- min_{j != i} D[i][j]
  best <- NearestNeighbor(D, 0)
  DFS_BnB(curr=0, depth=1, currCost=0, remMinSum=sum(minOut), visited={0})

Procedure DFS_BnB(curr, depth, currCost, remMinSum, visited):
  if depth == N:
    if currCost + D[curr][0] < best.cost: update best
    return
  if currCost + remMinSum >= best.cost: return  // Prune
  for each unvisited city next (ordered by D[curr][next] ascending):
    if currCost + D[curr][next] + (remMinSum - minOut[curr]) < best.cost:
      mark next visited; DFS_BnB(...); unmark next
```

---

## 9. Correctness Proofs (Summary)

Full formal proofs are maintained in [docs/correctness_proofs.md](correctness_proofs.md):
- **BFS**: Loop invariant on queue distance monotonicity proves `dist[v]` equals minimum hop count $\delta_h(s, v)$.
- **Dijkstra**: Settled-set invariant proves that when $u$ is popped with non-negative weights, `dist[u]` $= \delta(s, u)$.
- **A\***: Because $w(u, v) \ge \text{euclideanDistance}(u, v)$, the Euclidean heuristic satisfies $h(u) \le w(u, v) + h(v)$ (consistency) and $h(u) \le \delta(u, t)$ (admissibility), guaranteeing optimality upon popping `target`.
- **Bellman-Ford DP**: Induction on $k$ proves `prevDp[v]` is the minimum cost using $\le k$ edges; early termination when `!relaxed` is exact because no further state can improve.
- **Bitmask DP Scheduling**: Backward induction over $r = R \dots 0$ evaluates all feasible injective assignments respecting capacity and availability.
- **TSP Branch & Bound**: The lower bound $\text{currCost} + \sum_{u \in U \cup \{\text{curr}\}} \text{minOut}[u]$ never exceeds any valid tour completion, so pruning never discards an optimal tour.

---

## 10. Time and Space Complexity

Derived directly from the C++17 implementations (detailed in [docs/algorithm_analysis.md](algorithm_analysis.md)):

| Algorithm | Best Time | Average / Typical Time | Worst Time | Space |
|---|---|---|---|---|
| `bfsPath` | $\Omega(1)$ | $\Theta(V + E)$ | $O(V + E)$ | $\Theta(V)$ |
| `dfsPath` | $\Omega(1)$ | $\Theta(V + E)$ | $O(V + E)$ | $O(V + E)$ |
| `dijkstraPath` | $\Omega(1)$ | $\Theta((V + E)\log V)$ | $O((V + E)\log V)$ | $O(V + E)$ |
| `astarPath` | $\Omega(L \log V)$ | $O((V + E)\log V)$ | $O((V + E)\log V)$ | $O(V + E)$ |
| `dpDynamicRecalculate` | $\Omega(V + E)$ | $O(k_{\text{eff}}(V + E))$ | $O(V \cdot E)$ | $\Theta(V)$ |
| `greedySchedule` | $\Theta(R\log R + RV)$ | $\Theta(R\log R + RV)$ | $\Theta(R\log R + RV)$ | $\Theta(V + R)$ |
| `dpSchedule` | $\Theta(RV \cdot 2^V)$ | $\Theta(RV \cdot 2^V)$ | $\Theta(RV \cdot 2^V)$ | $\Theta(R \cdot 2^V)$ |
| `tspBranchAndBound` | $\Omega(N^2)$ | Sub-factorial (pruned) | $O(N!)$ | $\Theta(N) + \Theta(N^2)$ |
| `tspNearestNeighbor` | $\Theta(N^2)$ | $\Theta(N^2)$ | $\Theta(N^2)$ | $\Theta(N)$ |

---

## 11. Experimental Methodology & Benchmarking

The benchmarking harness (`cpp/src/benchmark.cpp`) isolates algorithm execution from file I/O using `std::chrono::high_resolution_clock` and averages repeated trials per input size:

- **Pathfinding**: $V \in \{10, 50, 100, 250, 500, 1000, 2000\}$ (avg degree $4$), measuring `Avg_Time_ms` and `Nodes_Explored` for BFS, DFS, Dijkstra, and A\*.
- **Dynamic Routing**: 4 sequential traffic scenarios (`Baseline_FreeFlow`, `Morning_Rush_Hour`, `Accident_RoadClosure`, `Traffic_Recovery`) recording route changes, cost deltas, and DP recalculation time.
- **Vehicle Scheduling**: $V = R \in \{4, 6, 8, 10, 12, 14\}$ comparing Greedy vs. Bitmask DP total cost, capacity utilization, and runtime.
- **TSP**: Exact Branch & Bound vs. Nearest Neighbor for $N \in \{4 \dots 12\}$, plus Nearest Neighbor scalability for $N \in \{20, 50, 100\}$.

### Build & Environment Verification Note
All 9 C++17 targets (`optimizer`, `benchmark`, `bfs`, `dfs`, `dijkstra`, `astar`, `dynamic_routing`, `vehicle_scheduling`, `tsp`) and the unit-test suite (`tests/test_all.cpp`) were compiled with `g++ 16.2.0 -std=c++17 -O2 -Wall -Wextra` with **zero errors and zero warnings**. On the development host, Windows 11 Smart App Control blocked direct execution of newly compiled unsigned `.exe` binaries; therefore, runtime execution of `benchmark.exe` and `test_all.exe` should be performed on a machine/environment permitting local unsigned executables (or Linux/WSL) to populate `data/output/*.csv` and generate the charts via `python python/performance_analysis.py`. Empirical timings depend on CPU architecture, compiler optimization flags (`-O2`), graph density, and test seeds.

---

## 12. Comparative Analysis, Advantages, and Limitations

1. **BFS/DFS vs. Dijkstra/A\***: BFS and DFS run in linear $O(V+E)$ time but ignore road weights, producing suboptimal weighted routes. Dijkstra guarantees weighted optimality; A\* achieves the same optimal cost while exploring fewer intersections using its admissible Euclidean heuristic.
2. **Dynamic Routing (Bellman-Ford DP)**: Cleanly models multi-stage shortest-path recalculation with $\Theta(V)$ rolling memory and early termination, though its $O(V \cdot E)$ worst-case bound makes it slower than Dijkstra on very large graphs without negative weights.
3. **Greedy vs. DP Scheduling**: Greedy runs in polynomial time $\Theta(R\log R + RV)$ and scales to large fleets, but can yield strictly suboptimal assignments (e.g., cost $101$ vs. DP's $5$ on the adversarial unit test). Bitmask DP guarantees global optimality but is limited to $V \le 18$.
4. **TSP Exact vs. Approximation**: TSP is NP-hard (decision version NP-complete via reduction from Hamiltonian Cycle). Branch & Bound guarantees the optimal tour for small instances ($N \le 12$), whereas Nearest Neighbor scales to $N = 100+$ in $\Theta(N^2)$ time at the cost of a non-zero approximation gap and no constant-factor worst-case guarantee on general graphs.

---

## 13. Conclusion

The **Smart City Transportation Optimizer** successfully extends the baseline repository into a modular, mathematically grounded C++17 and Python engineering project covering Graph Pathfinding, Dynamic Programming Traffic Routing, Greedy vs. DP Vehicle Scheduling, and Exact vs. Approximate TSP.

---

## 14. References

1. T. H. Cormen, C. E. Leiserson, R. L. Rivest, and C. Stein, *Introduction to Algorithms*, 4th ed., MIT Press, 2022.
2. J. Kleinberg and É. Tardos, *Algorithm Design*, Pearson, 2005.
3. P. E. Hart, N. J. Nilsson, and B. Raphael, "A Formal Basis for the Heuristic Determination of Minimum Cost Paths," *IEEE Transactions on Systems Science and Cybernetics*, vol. 4, no. 2, pp. 100–107, 1968.
