# Viva Preparation Guide — Smart City Transportation Optimizer

**Authors:** Ghania Jawed (62745), Samia Shahzad (64248), Aysha Khan  
**Course:** Design and Analysis of Algorithms (DAA) — Complex Engineering Problem (CEP)

This guide summarizes the key design choices, algorithmic trade-offs, and likely viva questions with concise, defensible answers grounded directly in our codebase.

---

## 1. Graph Representation & Pathfinding

- **Q: Why did you choose a directed weighted adjacency list (`Graph` in `cpp/include/graph.hpp`) instead of an adjacency matrix?**
  - **A:** City road networks are sparse ($E \approx 3V$ to $4V$). An adjacency list uses $\Theta(V + E)$ space instead of $\Theta(V^2)$, allowing Dijkstra and A\* to run in $O((V+E)\log V)$ instead of $O(V^2)$.
- **Q: Why are BFS and DFS not optimal for weighted shortest paths?**
  - **A:** BFS minimizes the number of edges (hops), ignoring edge weights (e.g., a 1-hop congested highway of cost $100$ beats a 3-hop bypass of cost $6$). DFS follows depth-first exploration arbitrarily and does not minimize either hops or cost.
- **Q: Why is A\* faster than Dijkstra in practice, and what makes your heuristic admissible?**
  - **A:** A\* prioritizes nodes by $f(u) = g(u) + h(u)$ where $h(u)$ is the Euclidean distance to the target. In our city model, every edge weight is $\ge$ Euclidean distance between endpoints, so $h(u)$ never overestimates the true remaining cost (admissible) and satisfies $h(u) \le w(u, v) + h(v)$ (consistent). Thus A\* is guaranteed optimal while exploring far fewer nodes.

---

## 2. Dynamic Traffic Routing

- **Q: How does your dynamic routing module work without just generating random numbers?**
  - **A:** We model realistic traffic scenarios (`Baseline_FreeFlow`, `Morning_Rush_Hour`, `Accident_RoadClosure`, `Traffic_Recovery`) using edge-weight multipliers on affected road segments, and recalculate optimal routes using **Bellman-Ford Dynamic Programming** (`dpDynamicRecalculate`).
- **Q: What is the DP state and recurrence?**
  - **A:** $\text{dp}[k][v]$ is the minimum travel cost from `start` to $v$ using at most $k$ edges. The recurrence is $\text{dp}[k][v] = \min(\text{dp}[k-1][v], \min_{(u,v)\in E}(\text{dp}[k-1][u] + w_t(u, v)))$, implemented with space-optimized 1D rolling arrays ($\Theta(V)$ space) and early termination.

---

## 3. Vehicle Scheduling & Resource Allocation

- **Q: What constraints are modeled in your vehicle scheduling problem?**
  - **A:** Each vehicle has an ID, passenger capacity, starting node, and availability flag; each route has a passenger demand and base cost. Assignments where a vehicle is unavailable or $\text{capacity} < \text{demand}$ are marked infeasible (`INF_ASSIGN`).
- **Q: Why compare Greedy against Bitmask DP?**
  - **A:** Greedy (`greedySchedule`) runs in $\Theta(R \log R + R \cdot V)$ time by picking the cheapest feasible vehicle for each high-demand route, but can get trapped into expensive remaining assignments (we demonstrate an instance where Greedy costs $101$ vs. DP's $5$). Bitmask DP (`dpSchedule`) explores all $2^V$ vehicle subsets in $\Theta(R \cdot V \cdot 2^V)$ time and guarantees global optimality, but does not scale beyond $V \approx 18$.

---

## 4. NP-Complete Subproblem: TSP

- **Q: Why is TSP NP-hard, and how do your two algorithms differ?**
  - **A:** Decision TSP is NP-complete (reducible from Hamiltonian Cycle), and Optimization TSP is NP-hard—no polynomial-time exact algorithm is known unless $\text{P} = \text{NP}$.
  - **Exact (`tspBranchAndBound`)**: Uses Nearest Neighbor as an initial upper bound and prunes subtrees whenever $\text{currCost} + \text{remainingMinSum} \ge \text{bestCost}$. It guarantees the optimal tour, with $O(N!)$ worst-case time, practical up to $N \approx 12$.
  - **Approximation (`tspNearestNeighbor`)**: Runs in $\Theta(N^2)$ time by greedily visiting the nearest unvisited city. It scales effortlessly to $N = 100+$ cities with a small empirical approximation gap, though it has no constant-factor worst-case approximation guarantee on general graphs.
