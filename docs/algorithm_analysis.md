# Complexity Analysis — Smart City Transportation Optimizer

This document derives the asymptotic time and space complexities (**Big $O$**, **$\Theta$**, and **$\Omega$**) directly from the C++17 implementations in `cpp/include/` and `cpp/src/`.

---

## 1. Graph Representation (`cpp/include/graph.hpp`)

- **Structure**: Directed weighted adjacency list `std::vector<std::vector<Edge>> adj_` of size $V$, plus `std::vector<NodeCoord> coords_` of size $V$.
- **Space Complexity**: $\Theta(V + E)$ where $V = |\text{intersections}|$ and $E = |\text{directed roads}|$.
- **Edge Weight Update (`updateEdgeWeight`)**: $O(\text{deg}^+(u))$ for edge $(u, v)$, which is $O(1)$ on sparse road networks.

---

## 2. Pathfinding Algorithms (`cpp/include/pathfinding.hpp`)

### 2.1 Breadth-First Search (`bfsPath`)
- **Data Structures**: `std::queue<int>`, `std::vector<bool> visited(V)`, `std::vector<double> dist(V)`, `std::vector<int> parent(V)`.
- **Time Complexity**:
  - **Full traversal (`target = -1`)**: $\Theta(V + E)$ on a connected component (each vertex is enqueued/dequeued at most once; each outgoing edge is inspected once).
  - **Target search (`target >= 0`)**:
    - **Best Case**: $\Omega(1)$ when `start == target` or `target` is an immediate neighbor.
    - **Worst / Average Case**: $O(V + E)$.
- **Space Complexity**: $\Theta(V)$ for `visited`, `dist`, `parent`, and the queue.

### 2.2 Depth-First Search (`dfsPath`)
- **Data Structures**: Explicit `std::stack<int>` (iterative to prevent call-stack overflow on $V \ge 1000$), `visited(V)`, `parent(V)`.
- **Time Complexity**:
  - **Best Case**: $\Omega(1)$ when `start == target`.
  - **Worst Case**: $O(V + E)$ (each vertex is marked visited once; each edge is inspected once).
  - **Full traversal**: $\Theta(V + E)$ on reachable component.
- **Space Complexity**: $O(V + E)$ worst-case for the explicit stack (since unvisited neighbors may be pushed before being popped), $\Theta(V)$ for `visited` and `parent`.

### 2.3 Dijkstra's Algorithm (`dijkstraPath`)
- **Data Structures**: Binary min-heap `std::priority_queue` storing `(dist, node)` pairs with lazy deletion (`if (d > res.dist[u]) continue;`).
- **Time Complexity**:
  - Each of the $E$ edge relaxations pushes at most one entry into the priority queue (max heap size $O(E)$), costing $O(\log E) = O(\log V)$ per push/pop.
  - **Worst Case**: $O((V + E) \log V)$.
  - **Full shortest-path tree on connected graph**: $\Theta((V + E) \log V)$.
  - **Best Case**: $\Omega(1)$ when `start == target`.
- **Space Complexity**: $O(V + E)$ (distance and parent arrays take $\Theta(V)$; lazy-deletion heap holds at most $O(E)$ entries).

### 2.4 A\* Search (`astarPath`)
- **Data Structures**: Binary min-heap keyed on $f(u) = g(u) + h(u)$, where $h(u) = \text{euclideanDistance}(u, \text{target})$, plus `closed(V)`.
- **Time Complexity**:
  - **Worst Case**: $O((V + E) \log V)$ (degenerates to Dijkstra when $h(u) = 0$ or all nodes have $f(u) \le f^*$).
  - **Best Case**: $\Omega(L \log V)$ when the heuristic guides the search directly along an optimal path of $L$ edges with minimal branching.
  - **Empirical Advantage**: Consistently explores significantly fewer nodes than Dijkstra on spatial city graphs.
- **Space Complexity**: $O(V + E)$ for `dist`, `parent`, `closed`, and the priority queue.

---

## 3. Dynamic Traffic Routing (`cpp/include/dynamic_routing.hpp`)

### Bellman-Ford Dynamic Programming (`dpDynamicRecalculate`)
- **DP Formulation**: `prevDp` and `currDp` arrays of size $V$, iterated for $k = 1 \dots V - 1$ phases with early termination (`if (!relaxed) break;`).
- **Time Complexity**:
  - **Worst Case**: $O(V \cdot E)$ (when the shortest path has $V - 1$ edges and relaxations occur in every phase).
  - **Best Case**: $\Omega(V + E)$ when the optimal distances converge in $O(1)$ phases (e.g., short-hop city corridors) and early termination triggers.
  - **Average Case**: $O(k_{\text{eff}} \cdot (V + E))$ where $k_{\text{eff}} \ll V$ is the longest shortest-path hop count.
- **Space Complexity**: $\Theta(V)$ due to 1D rolling DP arrays (`prevDp`, `currDp`, `parent`).

---

## 4. Vehicle Scheduling & Resource Allocation (`cpp/include/scheduling.hpp`)

Let $V$ = number of vehicles and $R$ = number of routes.

### 4.1 Greedy Scheduling (`greedySchedule`)
- **Algorithm**: Sorts $R$ routes by `passengerDemand` descending, then scans $V$ vehicles for each route.
- **Time Complexity**: $\Theta(R \log R + R \cdot V)$ (best, average, and worst case are identical).
- **Space Complexity**: $\Theta(V + R)$ for `routeOrder`, `vehicleUsed`, and `vehicleForRoute`.

### 4.2 Dynamic Programming Scheduling (`dpSchedule`)
- **DP Formulation**: `dp[r][mask]` over $r \in [0, R]$ and bitmask $\text{mask} \in [0, 2^V - 1]$.
- **Time Complexity**: $\Theta(R \cdot V \cdot 2^V)$ (evaluates all $R \cdot 2^V$ states, looping over $V$ vehicles per state).
- **Space Complexity**: $\Theta(R \cdot 2^V)$ for `dp` and `choice` tables.
- **Trade-off**: Guarantees global optimality under capacity and availability constraints, but exponential $2^V$ scaling limits exact bitmask DP to $V \le 18$, whereas Greedy scales polynomially to thousands of vehicles.

---

## 5. Traveling Salesman Problem (`cpp/include/tsp.hpp`)

Let $N$ = number of cities.

### 5.1 Exact TSP — Branch and Bound (`tspBranchAndBound`)
- **Algorithm**: Depth-first state-space search warm-started with Nearest Neighbor upper bound, using precomputed minimum outgoing edge lower bound $\text{LB} = \text{currCost} + \text{remainingMinSum}$.
- **Time Complexity**:
  - **Worst Case**: $O(N!)$ (if lower-bound pruning is ineffective on symmetric/equal-weight graphs).
  - **Best Case**: $\Omega(N^2)$ (Nearest Neighbor warm start + immediate pruning of subtrees).
- **Space Complexity**: $\Theta(N)$ recursion stack + $\Theta(N^2)$ for the input distance matrix.

### 5.2 Approximate TSP — Nearest Neighbor (`tspNearestNeighbor`)
- **Algorithm**: In $N - 1$ steps, scans all $N$ cities to pick the nearest unvisited city.
- **Time Complexity**: $\Theta(N^2)$ across all cases.
- **Space Complexity**: $\Theta(N)$ for `visited` and `tour` (excluding the $O(N^2)$ input matrix).
- **Approximation Note**: Runs in polynomial time $O(N^2)$ vs. $O(N!)$, but does **not** guarantee a constant-factor approximation ratio on general graphs.
