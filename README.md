# Smart City Transportation Optimizer

**A Multi-Algorithm Approach to Traffic Routing and Resource Allocation**  
*Design and Analysis of Algorithms (DAA) — Complex Engineering Problem (CEP)*

**Author:** Ghania Jawed

---

## 1. Overview & Problem Statement

Rapid urbanization leads to severe traffic congestion, suboptimal route selection, and inefficient public transit allocation. This project models a smart city road network as a **weighted, directed graph** and integrates multiple algorithmic paradigms—**Graph Traversal**, **Greedy**, **Dynamic Programming**, **Branch and Bound**, and **Approximation Algorithms**—into a unified C++17 optimization system with Python-based empirical visualization.

## 2. Objectives

1. Model a city road network as a directed, weighted graph with 2D intersection coordinates.
2. Implement and compare **BFS**, **DFS**, **Dijkstra's Algorithm**, and **A\* Search** (with an admissible Euclidean heuristic).
3. Extend shortest-path routing to **Dynamic Traffic Routing** using **Bellman-Ford Dynamic Programming** across realistic traffic scenarios.
4. Solve **Vehicle Scheduling & Resource Allocation** under capacity and availability constraints using **Greedy** vs. **Bitmask Dynamic Programming**.
5. Solve the **NP-Hard Traveling Salesman Problem (TSP)** using **Exact Branch & Bound** and **Nearest Neighbor Approximation**, analyzing the execution-time vs. solution-quality trade-off.
6. Provide formal asymptotic complexity derivations ($O, \Theta, \Omega$), correctness proofs, unit tests, and empirical benchmarking.

## 3. Implemented Algorithms

| Module | Paradigm | Algorithm | Time Complexity | Space Complexity |
|---|---|---|---|---|
| Pathfinding | Unweighted Traversal | **BFS** (`bfsPath`) | $O(V + E)$ | $\Theta(V)$ |
| Pathfinding | Unweighted Traversal | **DFS** (`dfsPath`, iterative) | $O(V + E)$ | $O(V + E)$ |
| Pathfinding | Greedy / Shortest Path | **Dijkstra** (`dijkstraPath`) | $O((V + E)\log V)$ | $O(V + E)$ |
| Pathfinding | Informed Heuristic | **A\*** (`astarPath`, Euclidean $h$) | $O((V + E)\log V)$ worst | $O(V + E)$ |
| Dynamic Routing | Dynamic Programming | **Bellman-Ford DP** (`dpDynamicRecalculate`) | $O(V \cdot E)$ worst, $\Omega(V+E)$ best | $\Theta(V)$ |
| Vehicle Scheduling | Greedy | **Demand-Sorted Greedy** (`greedySchedule`) | $\Theta(R \log R + R \cdot V)$ | $\Theta(V + R)$ |
| Vehicle Scheduling | Dynamic Programming | **Bitmask DP** (`dpSchedule`) | $\Theta(R \cdot V \cdot 2^V)$ | $\Theta(R \cdot 2^V)$ |
| TSP (Exact) | Branch and Bound | **B&B + Lower Bound** (`tspBranchAndBound`) | $O(N!)$ worst | $\Theta(N)$ stack + $\Theta(N^2)$ |
| TSP (Approx) | Greedy Heuristic | **Nearest Neighbor** (`tspNearestNeighbor`) | $\Theta(N^2)$ | $\Theta(N)$ |

## 4. Folder Structure

```text
SmartCityTransportOptimizer/
├── cpp/
│   ├── include/
│   │   ├── graph.hpp               # Directed weighted graph + city generator + CSV loader
│   │   ├── pathfinding.hpp         # BFS, iterative DFS, Dijkstra, A*
│   │   ├── dynamic_routing.hpp     # Bellman-Ford DP & traffic scenario simulator
│   │   ├── scheduling.hpp          # Greedy & Bitmask DP vehicle scheduling
│   │   └── tsp.hpp                 # Exact Branch & Bound & Nearest Neighbor TSP
│   ├── src/
│   │   ├── main.cpp                # Integrated 4-module Smart City Optimizer demo
│   │   ├── benchmark.cpp           # High-resolution empirical benchmark suite
│   │   ├── bfs.cpp                 # Standalone BFS CLI
│   │   ├── dfs.cpp                 # Standalone DFS CLI
│   │   ├── dijkstra.cpp            # Standalone Dijkstra CLI
│   │   ├── astar.cpp               # Standalone A* vs Dijkstra CLI
│   │   ├── dynamic_routing.cpp     # Standalone DP dynamic traffic demo
│   │   ├── vehicle_Scheduling.cpp  # Standalone Greedy vs DP scheduling demo
│   │   └── tsp.cpp                 # Standalone TSP Exact vs Approx CLI
│   └── CMakeLists.txt
├── python/
│   ├── plot_results.py             # Baseline pathfinding & dynamic routing plots
│   ├── plot_vehicle_scheduling.py  # Greedy vs DP per-route scheduling plot
│   └── performance_analysis.py     # Scaling & comparative benchmark charts
├── data/                           # Baseline & generated benchmark CSVs / PNGs
├── docs/
│   ├── algorithm_analysis.md       # O / Theta / Omega complexity derivations
│   ├── correctness_proofs.md       # Loop invariants, induction, & lower-bound proofs
│   ├── project_report.md           # Complete 10–15 page academic report
│   └── viva_guide.md               # Viva Q&A preparation guide
├── tests/
│   └── test_all.cpp                # Unit & edge-case test suite
├── requirements.txt
└── README.md
```

## 5. Prerequisites & Installation

- **C++17 Compiler**: `g++` (GCC 9+ / MinGW-w64) or `clang++` or MSVC, plus optional `cmake` (3.14+).
- **Python 3.10+** with `pandas` and `matplotlib`:

```bash
pip install -r requirements.txt
```

## 6. Compilation & Execution

### Windows (PowerShell with MinGW-w64 `g++`)

```powershell
mkdir cpp\build -Force

# Compile integrated optimizer, benchmark suite, and unit tests
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/main.cpp -o cpp/build/optimizer.exe
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/benchmark.cpp -o cpp/build/benchmark.exe
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include tests/test_all.cpp -o cpp/build/test_all.exe

# Compile individual modules
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/bfs.cpp -o cpp/build/bfs.exe
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/dfs.cpp -o cpp/build/dfs.exe
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/dijkstra.cpp -o cpp/build/dijkstra.exe
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/astar.cpp -o cpp/build/astar.exe
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/dynamic_routing.cpp -o cpp/build/dynamic_routing.exe
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/vehicle_Scheduling.cpp -o cpp/build/vehicle_scheduling.exe
g++ -std=c++17 -O2 -Wall -Wextra -Icpp/include cpp/src/tsp.cpp -o cpp/build/tsp.exe

# Run tests, integrated demo, and benchmarks
.\cpp\build\test_all.exe
.\cpp\build\optimizer.exe
.\cpp\build\benchmark.exe
```

### Linux / macOS (CMake or `g++`)

```bash
cmake -S cpp -B cpp/build -DCMAKE_BUILD_TYPE=Release
cmake --build cpp/build
ctest --test-dir cpp/build --output-on-failure
./cpp/build/optimizer
./cpp/build/benchmark
```

### Interactive Web UI

Launch the interactive single-algorithm explorer UI (serves `ui/index.html` on `http://127.0.0.1:8000`):

```bash
python ui/server.py
```

Or open `ui/index.html` directly in any modern web browser.

### Visualization (Windows & Linux)

```bash
python python/plot_results.py
python python/plot_vehicle_scheduling.py
python python/performance_analysis.py
```

Generated benchmark CSVs and PNG charts are saved in `data/output/`.

## 7. Known Limitations

- **Bitmask DP Scheduling** (`dpSchedule`) is exact up to $V \le 18$ vehicles due to $\Theta(R \cdot V \cdot 2^V)$ state-space growth.
- **Exact TSP Branch & Bound** (`tspBranchAndBound`) is practical up to $N \approx 12$ cities; larger instances should use `tspNearestNeighbor`.
- **Nearest Neighbor TSP** runs in $\Theta(N^2)$ time but provides no constant-factor worst-case approximation guarantee on general graphs.
- **Windows Smart App Control**: On Windows 11 systems with Smart App Control enabled, newly compiled unsigned `.exe` binaries may require allowing local developer builds or running under WSL/Linux.
