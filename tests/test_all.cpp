#include "../cpp/include/dynamic_routing.hpp"
#include "../cpp/include/graph.hpp"
#include "../cpp/include/pathfinding.hpp"
#include "../cpp/include/scheduling.hpp"
#include "../cpp/include/tsp.hpp"

#include <cassert>
#include <cmath>
#include <iostream>
#include <stdexcept>
#include <vector>

using namespace smartcity;

static bool approxEqual(double a, double b, double eps = 1e-6) {
    return std::abs(a - b) <= eps;
}

void testGraphValidationAndEdgeCases() {
    // Empty graph
    Graph empty(0);
    assert(empty.numNodes() == 0);
    assert(!bfsPath(empty, 0, 0).found);
    assert(!dijkstraPath(empty, 0, 0).found);
    assert(!astarPath(empty, 0, 0).found);

    // Single-node graph
    Graph single(1);
    auto rBfs = bfsPath(single, 0, 0);
    auto rDijk = dijkstraPath(single, 0, 0);
    auto rAstar = astarPath(single, 0, 0);
    assert(rBfs.found && rBfs.path == std::vector<int>({0}));
    assert(rDijk.found && approxEqual(rDijk.totalCost, 0.0));
    assert(rAstar.found && approxEqual(rAstar.totalCost, 0.0));

    // Negative edge weight rejection
    bool threw = false;
    try {
        single.addEdge(0, 0, -5.0);
    } catch (const std::invalid_argument&) {
        threw = true;
    }
    assert(threw);

    // Disconnected graph & unreachable target
    Graph disc(4);
    disc.addEdge(0, 1, 2.0);
    disc.addEdge(2, 3, 2.0);
    assert(!bfsPath(disc, 0, 3).found);
    assert(!dfsPath(disc, 0, 3).found);
    assert(!dijkstraPath(disc, 0, 3).found);
    assert(!astarPath(disc, 0, 3).found);

    std::cout << "[PASS] testGraphValidationAndEdgeCases\n";
}

void testPathfindingCorrectnessAndOptimality() {
    // Weighted graph where BFS hop-optimal != Dijkstra/A* cost-optimal
    Graph g(4);
    g.setCoord(0, 0, 0);
    g.setCoord(1, 1, 1);
    g.setCoord(2, 2, 1);
    g.setCoord(3, 3, 0);

    // Direct 1-hop road 0->3 has high cost 100
    g.addEdge(0, 3, 100.0);
    // 3-hop route 0->1->2->3 has total cost 6.0 (>= Euclidean distances)
    g.addEdge(0, 1, 2.0);
    g.addEdge(1, 2, 2.0);
    g.addEdge(2, 3, 2.0);

    PathResult rBfs = bfsPath(g, 0, 3);
    PathResult rDijk = dijkstraPath(g, 0, 3);
    PathResult rAstar = astarPath(g, 0, 3);

    assert(rBfs.found && rBfs.path == std::vector<int>({0, 3}));
    assert(approxEqual(rBfs.totalCost, 100.0));  // Suboptimal weighted cost

    assert(rDijk.found && approxEqual(rDijk.totalCost, 6.0));
    assert(rDijk.path == std::vector<int>({0, 1, 2, 3}));

    assert(rAstar.found && approxEqual(rAstar.totalCost, 6.0));
    assert(rAstar.path == std::vector<int>({0, 1, 2, 3}));

    // Cross-check A* optimality against Dijkstra on random reproducible graphs
    for (int seed = 1; seed <= 5; ++seed) {
        Graph rg = Graph::generateRandomCity(50, 4, seed);
        auto d = dijkstraPath(rg, 0, 49);
        auto a = astarPath(rg, 0, 49);
        assert(d.found == a.found);
        if (d.found) {
            assert(approxEqual(d.totalCost, a.totalCost, 1e-4));
        }
    }

    std::cout << "[PASS] testPathfindingCorrectnessAndOptimality\n";
}

void testDynamicRoutingDP() {
    Graph g(4);
    g.addEdge(0, 1, 2.0);
    g.addEdge(1, 3, 2.0);  // Baseline 0->1->3 cost = 4
    g.addEdge(0, 2, 5.0);
    g.addEdge(2, 3, 5.0);  // Alternate 0->2->3 cost = 10

    std::vector<TrafficScenario> scenarios = {
        {"FreeFlow", "Normal", {}},
        {"Congestion", "5x on 1->3", {{1, 3, 5.0}}}  // 0->1->3 becomes 2 + 10 = 12 > 10
    };
    auto hist = simulateDynamicTraffic(g, 0, 3, scenarios);
    assert(hist.size() == 2);
    assert(hist[0].updatedRoute.path == std::vector<int>({0, 1, 3}));
    assert(approxEqual(hist[0].updatedRoute.totalCost, 4.0));

    assert(hist[1].routeChanged == true);
    assert(hist[1].updatedRoute.path == std::vector<int>({0, 2, 3}));
    assert(approxEqual(hist[1].updatedRoute.totalCost, 10.0));

    std::cout << "[PASS] testDynamicRoutingDP\n";
}

void testVehicleSchedulingGreedyVsDP() {
    // Classic instance where Greedy is suboptimal compared to DP
    std::vector<Vehicle> vehicles = {{0, 50, 0, true}, {1, 50, 1, true}};
    std::vector<TransportRoute> routes = {{0, 0, 1, 30, 0.0}, {1, 1, 0, 20, 0.0}};
    // Route 0 (demand 30, processed first): Greedy picks V0 (cost 1 < 2), leaving V1 for Route 1 (cost 100) => 101
    // Optimal DP: V1->R0 (cost 2) + V0->R1 (cost 3) => 5
    std::vector<std::vector<double>> dispatch = {
        {1.0, 3.0},
        {2.0, 100.0}
    };
    auto inst = SchedulingInstance::fromVehiclesAndRoutes(vehicles, routes, dispatch);
    auto gRes = greedySchedule(inst);
    auto dpRes = dpSchedule(inst);

    assert(gRes.feasible && approxEqual(gRes.totalCost, 101.0));
    assert(dpRes.feasible && approxEqual(dpRes.totalCost, 5.0));
    assert(dpRes.vehicleForRoute == std::vector<int>({1, 0}));

    // Capacity constraint test: V0 cannot serve Route 0 if capacity < demand
    vehicles[0].capacity = 10;
    auto instCap = SchedulingInstance::fromVehiclesAndRoutes(vehicles, routes, dispatch);
    auto dpCap = dpSchedule(instCap);
    assert(dpCap.feasible && dpCap.vehicleForRoute[0] == 1 && dpCap.vehicleForRoute[1] == 0);

    std::cout << "[PASS] testVehicleSchedulingGreedyVsDP\n";
}

void testTSPExactAndApprox() {
    // Known optimal 4-city symmetric TSP: square of side 10 -> optimal tour = 40
    std::vector<std::vector<double>> sq = {
        {0, 10, 14.14, 10},
        {10, 0, 10, 14.14},
        {14.14, 10, 0, 10},
        {10, 14.14, 10, 0}
    };
    auto exact = tspBranchAndBound(sq);
    auto approx = tspNearestNeighbor(sq, 0);
    assert(exact.valid && approxEqual(exact.totalCost, 40.0));
    assert(exact.tour.size() == 5 && exact.tour.front() == 0 && exact.tour.back() == 0);
    assert(approx.valid && approx.totalCost >= exact.totalCost - 1e-6);

    // Single-city TSP
    std::vector<std::vector<double>> one = {{0.0}};
    assert(tspBranchAndBound(one).valid && approxEqual(tspBranchAndBound(one).totalCost, 0.0));

    // Invalid empty matrix rejection
    bool threw = false;
    try {
        tspBranchAndBound({});
    } catch (const std::invalid_argument&) {
        threw = true;
    }
    assert(threw);

    std::cout << "[PASS] testTSPExactAndApprox\n";
}

int main() {
    testGraphValidationAndEdgeCases();
    testPathfindingCorrectnessAndOptimality();
    testDynamicRoutingDP();
    testVehicleSchedulingGreedyVsDP();
    testTSPExactAndApprox();
    std::cout << "\nALL UNIT & EDGE-CASE TESTS PASSED!\n";
    return 0;
}
