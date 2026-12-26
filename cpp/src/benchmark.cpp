#include "../include/dynamic_routing.hpp"
#include "../include/graph.hpp"
#include "../include/pathfinding.hpp"
#include "../include/scheduling.hpp"
#include "../include/tsp.hpp"

#include <chrono>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <sstream>
#include <vector>

using namespace smartcity;
namespace fs = std::filesystem;

static std::string resolveOutputDir() {
    if (fs::exists("data")) {
        fs::create_directories("data/output");
        return "data/output";
    }
    if (fs::exists("../../data")) {
        fs::create_directories("../../data/output");
        return "../../data/output";
    }
    fs::create_directories("data/output");
    return "data/output";
}

template <typename Fn>
double measureMs(Fn&& fn, int trials) {
    auto start = std::chrono::high_resolution_clock::now();
    for (int t = 0; t < trials; ++t) {
        fn();
    }
    auto end = std::chrono::high_resolution_clock::now();
    return std::chrono::duration<double, std::milli>(end - start).count() / trials;
}

int main() {
    std::string outDir = resolveOutputDir();
    std::cout << "Running Smart City Transportation Optimizer Benchmarks...\n";
    std::cout << "Output directory: " << outDir << "\n\n";

    // 1. Pathfinding Benchmark (BFS, DFS, Dijkstra, A*)
    {
        std::ofstream pf(outDir + "/pathfinding_benchmark.csv");
        pf << "Nodes,Edges,Algorithm,Avg_Time_ms,Nodes_Explored,Found,Path_Cost\n";

        std::vector<int> sizes = {10, 50, 100, 250, 500, 1000, 2000};
        for (int n : sizes) {
            Graph g = Graph::generateRandomCity(n, 4, 42 + static_cast<unsigned int>(n));
            int src = 0, dst = n - 1;
            int trials = (n <= 250) ? 20 : 10;

            PathResult rBfs, rDfs, rDijk, rAstar;
            double tBfs = measureMs([&]() { rBfs = bfsPath(g, src, dst); }, trials);
            double tDfs = measureMs([&]() { rDfs = dfsPath(g, src, dst); }, trials);
            double tDijk = measureMs([&]() { rDijk = dijkstraPath(g, src, dst); }, trials);
            double tAstar = measureMs([&]() { rAstar = astarPath(g, src, dst); }, trials);

            int m = g.numEdges();
            pf << n << "," << m << ",BFS," << tBfs << "," << rBfs.nodesExplored << "," << rBfs.found << "," << (rBfs.found ? rBfs.totalCost : -1.0) << "\n";
            pf << n << "," << m << ",DFS," << tDfs << "," << rDfs.nodesExplored << "," << rDfs.found << "," << (rDfs.found ? rDfs.totalCost : -1.0) << "\n";
            pf << n << "," << m << ",Dijkstra," << tDijk << "," << rDijk.nodesExplored << "," << rDijk.found << "," << (rDijk.found ? rDijk.totalCost : -1.0) << "\n";
            pf << n << "," << m << ",A*," << tAstar << "," << rAstar.nodesExplored << "," << rAstar.found << "," << (rAstar.found ? rAstar.totalCost : -1.0) << "\n";

            std::cout << "[Pathfinding N=" << std::setw(4) << n << "] "
                      << "BFS=" << tBfs << "ms, DFS=" << tDfs << "ms, "
                      << "Dijkstra=" << tDijk << "ms (exp=" << rDijk.nodesExplored << "), "
                      << "A*=" << tAstar << "ms (exp=" << rAstar.nodesExplored << ")\n";
        }
        pf.close();
    }

    // 2. Dynamic Traffic Routing Benchmark
    {
        std::ofstream dr(outDir + "/dynamic_routing_benchmark.csv");
        dr << "Round,Scenario,Prev_Cost,Updated_Cost,Cost_Delta,Route_Changed,Recalc_Time_ms\n";

        Graph g(6);
        g.addEdge(0, 1, 4.0); g.addEdge(1, 3, 4.0); g.addEdge(3, 5, 4.0);
        g.addEdge(0, 2, 5.0); g.addEdge(2, 4, 5.0); g.addEdge(4, 5, 5.0);
        g.addEdge(1, 4, 6.0); g.addEdge(2, 3, 7.0);

        std::vector<TrafficScenario> scenarios = {
            {"Baseline_FreeFlow", "Normal", {}},
            {"Morning_Rush_Hour", "3.0x on 1->3", {{1, 3, 3.0}}},
            {"Accident_Closure", "10.0x on 1->3, 1.5x on 2->4", {{1, 3, 10.0}, {2, 4, 1.5}}},
            {"Traffic_Recovery", "1.2x on 1->3, 1.3x on 0->1", {{1, 3, 1.2}, {0, 1, 1.3}}}
        };

        auto history = simulateDynamicTraffic(g, 0, 5, scenarios);
        for (size_t i = 0; i < history.size(); ++i) {
            applyTrafficScenario(g, scenarios[i]);
            double tDp = measureMs([&]() { dpDynamicRecalculate(g, 0, 5); }, 50);
            const auto& cmp = history[i];
            dr << (i + 1) << "," << cmp.scenarioName << ","
               << cmp.previousRoute.totalCost << "," << cmp.updatedRoute.totalCost << ","
               << cmp.costDelta << "," << (cmp.routeChanged ? 1 : 0) << "," << tDp << "\n";
        }
        dr.close();
        std::cout << "\n[Dynamic Routing] Saved 4-scenario DP comparison.\n";
    }

    // 3. Vehicle Scheduling Benchmark (Greedy vs DP)
    {
        std::ofstream sc(outDir + "/scheduling_benchmark.csv");
        sc << "Size,Algorithm,Avg_Time_ms,Total_Cost,Avg_Utilization_Percent,Feasible,States_Explored\n";

        std::vector<int> sizes = {4, 6, 8, 10, 12, 14};
        for (int n : sizes) {
            SchedulingInstance inst = SchedulingInstance::generateRandom(n, n, 100 + static_cast<unsigned int>(n));
            int trials = (n <= 10) ? 10 : 3;

            ScheduleResult gRes, dpRes;
            double tG = measureMs([&]() { gRes = greedySchedule(inst); }, trials);
            double tDp = measureMs([&]() { dpRes = dpSchedule(inst); }, trials);

            sc << n << ",Greedy," << tG << "," << gRes.totalCost << "," << gRes.avgCapacityUtilization << "," << gRes.feasible << "," << gRes.statesExplored << "\n";
            sc << n << ",DynamicProgramming," << tDp << "," << dpRes.totalCost << "," << dpRes.avgCapacityUtilization << "," << dpRes.feasible << "," << dpRes.statesExplored << "\n";

            std::cout << "[Scheduling N=" << std::setw(2) << n << "] "
                      << "Greedy=" << tG << "ms (cost=" << gRes.totalCost << "), "
                      << "DP=" << tDp << "ms (cost=" << dpRes.totalCost << ")\n";
        }
        sc.close();
    }

    // 4. TSP Benchmark (Branch & Bound vs Nearest Neighbor)
    {
        std::ofstream tsp(outDir + "/tsp_benchmark.csv");
        tsp << "Cities,Algorithm,Avg_Time_ms,Tour_Cost,Approx_Gap_Percent,Nodes_Explored,Branches_Pruned\n";

        std::vector<int> exactSizes = {4, 5, 6, 7, 8, 9, 10, 11, 12};
        std::cout << "\n";
        for (int n : exactSizes) {
            auto mat = generateEuclideanTSPMatrix(n, 500 + static_cast<unsigned int>(n));
            int trials = (n <= 9) ? 10 : 3;

            TSPResult exactRes, approxRes;
            double tExact = measureMs([&]() { exactRes = tspBranchAndBound(mat); }, trials);
            double tApprox = measureMs([&]() { approxRes = tspNearestNeighbor(mat, 0); }, 20);
            double gap = computeApproximationGapPercent(approxRes.totalCost, exactRes.totalCost);

            tsp << n << ",BranchAndBound," << tExact << "," << exactRes.totalCost << ",0.0," << exactRes.nodesExplored << "," << exactRes.branchesPruned << "\n";
            tsp << n << ",NearestNeighbor," << tApprox << "," << approxRes.totalCost << "," << gap << "," << approxRes.nodesExplored << ",0\n";

            std::cout << "[TSP N=" << std::setw(2) << n << "] "
                      << "B&B=" << tExact << "ms (cost=" << exactRes.totalCost << ", pruned=" << exactRes.branchesPruned << "), "
                      << "NN=" << tApprox << "ms (cost=" << approxRes.totalCost << ", gap=" << gap << "%)\n";
        }

        // Additional scalability points for Nearest Neighbor only (exact B&B is infeasible at N >= 20)
        for (int n : {20, 50, 100}) {
            auto mat = generateEuclideanTSPMatrix(n, 500 + static_cast<unsigned int>(n));
            TSPResult approxRes;
            double tApprox = measureMs([&]() { approxRes = tspNearestNeighbor(mat, 0); }, 20);
            tsp << n << ",NearestNeighbor," << tApprox << "," << approxRes.totalCost << ",NA," << approxRes.nodesExplored << ",0\n";
            std::cout << "[TSP Scalability N=" << std::setw(3) << n << "] NN=" << tApprox << "ms (cost=" << approxRes.totalCost << ")\n";
        }
        tsp.close();
    }

    std::cout << "\nAll benchmarks completed successfully!\n";
    return 0;
}
