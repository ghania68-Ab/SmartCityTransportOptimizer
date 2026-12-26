# Correctness Proofs — Smart City Transportation Optimizer

This document provides formal correctness proofs (using **loop invariants**, **inductive proofs**, and **recurrence relations**) for the implemented algorithms.

---

## 1. Breadth-First Search (`bfsPath`)

- **Claim**: For an unweighted directed graph $G = (V, E)$ and source $s$, `bfsPath` computes the minimum hop count $\delta_h(s, v)$ for every reachable vertex $v \in V$.
- **Loop Invariant**: At the start of each `while (!q.empty())` iteration:
  1. For every vertex $u$ in `q`, `dist[u]` equals $\delta_h(s, u)$.
  2. Vertices in `q` are ordered monotonically by `dist`: if $q = \langle v_1, v_2, \dots, v_r \rangle$, then $\text{dist}[v_1] \le \text{dist}[v_2] \le \dots \le \text{dist}[v_r] \le \text{dist}[v_1] + 1$.
  3. Every already-visited vertex $w \notin q$ has `dist[w]` $= \delta_h(s, w) \le \text{dist}[v_1]$.
- **Initialization**: Before the loop, `q = [s]`, `dist[s] = 0 = \delta_h(s, s)`, and all invariants hold trivially.
- **Maintenance**: Popping $u = v_1$ (minimum distance $d$) and discovering unvisited neighbor $v$ sets `dist[v] = d + 1` and pushes $v$ to the back of `q`. Because $u$ had the minimum distance $d$, no shorter path to $v$ can exist through any remaining vertex in `q`, so `dist[v] = \delta_h(s, v)` and monotonicity is preserved.
- **Termination**: When `q` is empty, all reachable vertices have been visited with exact hop-count distances.
- **Why BFS is suboptimal for weighted graphs**: BFS minimizes edge count, not $\sum w(e)$. A 1-hop road of cost $100$ is preferred over a 3-hop path of total cost $6$.

---

## 2. Dijkstra's Algorithm (`dijkstraPath`)

- **Claim**: Given non-negative edge weights $w(u, v) \ge 0$, when vertex $u$ is popped from the min-heap with `d == dist[u]`, `dist[u]` equals the true shortest-path weight $\delta(s, u)$.
- **Loop Invariant**: Let $S$ be the set of settled vertices (popped with `d == dist[u]`). At the start of each iteration:
  1. For all $x \in S$, `dist[x]` $= \delta(s, x)$.
  2. For all $y \notin S$, `dist[y]` is the shortest path weight from $s$ to $y$ using only intermediate vertices in $S$.
- **Initialization**: $S = \emptyset$, `dist[s] = 0 = \delta(s, s)`, all other `dist[y] = INF`.
- **Maintenance**: Suppose $u \notin S$ is the minimum-`dist` vertex popped. If there were a shorter path $P$ from $s$ to $u$, let $(x, y)$ be the first edge on $P$ leaving $S$ ($x \in S, y \notin S$). Then $\text{weight}(P) \ge \text{dist}[y] \ge \text{dist}[u]$ (since edge weights are non-negative and $u$ was minimum in the priority queue), a contradiction. Relaxing $(u, v)$ updates `dist[v]` for $S \cup \{u\}$.
- **Termination**: When `target` is popped (or `pq` is empty), $\text{dist}[\text{target}] = \delta(s, \text{target})$.

---

## 3. A\* Search (`astarPath`)

- **Heuristic**: $h(u) = \text{euclideanDistance}(u, t)$.
- **Admissibility & Consistency**: In our city model, every edge $(u, v)$ has weight $w(u, v) \ge \text{euclideanDistance}(u, v)$. By the triangle inequality in $\mathbb{R}^2$:
  $$h(u) = \text{dist}(u, t) \le \text{dist}(u, v) + \text{dist}(v, t) \le w(u, v) + h(v)$$
  Thus $h$ is **consistent** (monotone) and therefore **admissible** ($h(u) \le \delta(u, t)$).
- **Correctness**: Because $h$ is consistent, $f(u) = g(u) + h(u)$ is non-decreasing along any path. Therefore, the first time `target` is popped from the min-heap and added to `closed`, $g(\text{target}) = f(\text{target}) - h(\text{target}) = f(\text{target}) - 0 = \delta(s, \text{target})$ is guaranteed optimal.

---

## 4. Dynamic Traffic Routing — Bellman-Ford DP (`dpDynamicRecalculate`)

- **Recurrence Relation**:
  $$\text{dp}[0][s] = 0, \quad \text{dp}[0][v] = \infty \; (v \ne s)$$
  $$\text{dp}[k][v] = \min\left(\text{dp}[k-1][v], \; \min_{(u,v) \in E} (\text{dp}[k-1][u] + w_t(u, v))\right)$$
- **Inductive Proof**:
  - *Base Case ($k = 0$)*: The only path with $\le 0$ edges is $s \to s$ of cost $0$.
  - *Inductive Step*: Assume `prevDp[u]` equals the minimum-cost path from $s$ to $u$ using at most $k - 1$ edges. Any path from $s$ to $v$ using at most $k$ edges either uses $\le k-1$ edges (cost $\text{dp}[k-1][v]$) or ends with some edge $(u, v)$ preceded by a path of $\le k-1$ edges to $u$ (cost $\text{dp}[k-1][u] + w_t(u, v)$). Taking the minimum over all incoming edges $(u, v)$ yields $\text{dp}[k][v]$.
- **Termination**: Since $w_t(u, v) \ge 0$, simple shortest paths have at most $V - 1$ edges, so $\text{dp}[V-1][v] = \delta(s, v)$. If an iteration produces no relaxation (`!relaxed`), $\text{dp}[k] = \text{dp}[k-1]$ for all future $k$, so early termination is exact.

---

## 5. Vehicle Scheduling — Bitmask DP (`dpSchedule`)

- **Recurrence Relation**:
  $$\text{dp}[R][\text{mask}] = 0$$
  $$\text{dp}[r][\text{mask}] = \min_{v \notin \text{mask},\; c[v][r] < \infty} \big(c[v][r] + \text{dp}[r+1][\text{mask} \cup \{v\}]\big)$$
- **Correctness**: By backward induction from $r = R$ down to $0$, `dp[r][mask]` considers every feasible bijection from remaining routes $\{r, \dots, R-1\}$ to unassigned vehicles $V \setminus \text{mask}$. Because `costMatrix[v][r] = INF_ASSIGN` whenever vehicle $v$ is unavailable or $\text{cap}[v] < \text{demand}[r]$, infeasible assignments are excluded, and `dp[0][0]` equals the global minimum operational cost.
- **Greedy Suboptimality**: `greedySchedule` makes locally optimal choices per route without lookahead and can be trapped into high-cost remaining assignments (verified in `testVehicleSchedulingGreedyVsDP`, where Greedy = 101 vs. DP = 5).

---

## 6. Traveling Salesman Problem — Branch & Bound (`tspBranchAndBound`)

- **Lower Bound Admissibility**: At partial tour $(v_0, v_1, \dots, v_k)$ with cost $C_{\text{curr}}$ and unvisited set $U$, any valid completion must exit $v_k$ and each vertex $u \in U$ via at least one outgoing edge of weight $\ge \text{minOut}[u]$. Hence:
  $$\text{LB} = C_{\text{curr}} + \text{minOut}[v_k] + \sum_{u \in U} \text{minOut}[u] \le C_{\text{complete}}$$
- **Correctness**: Because $\text{LB}$ never overestimates the cost of any completion in the subtree, pruning whenever $\text{LB} \ge \text{best.totalCost}$ can never discard a strictly better Hamiltonian cycle. Since the search explores all unpruned permutations, the final `best.totalCost` is globally optimal.
