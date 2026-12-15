#include "../include/scheduling.hpp"

#include <filesystem>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>

using namespace smartcity;
namespace fs = std::filesystem;

static std::string resolveDataDir() {
    if (fs::exists("data")) return "data";
    if (fs::exists("../../data")) return "../../data";
    fs::create_directories("data");
    return "data";
}

int main() {
    // Realistic city bus/shuttle scheduling instance with capacities, availability, and route demands
    std::vector<Vehicle> vehicles = {
        {0, 50, 0, true},   // Bus 0: cap 50
        {1, 35, 1, true},   // Shuttle 1: cap 35
        {2, 45, 2, true},   // Bus 2: cap 45
        {3, 30, 3, true}    // Minibus 3: cap 30
    };

    std::vector<TransportRoute> routes = {
        {0, 0, 2, 40, 12.0},  // Route 0: demand 40 (needs Bus 0 or Bus 2)
        {1, 1, 3, 32, 10.0},  // Route 1: demand 32
        {2, 2, 0, 25, 8.0},   // Route 2: demand 25
        {3, 3, 1, 28, 9.0}    // Route 3: demand 28
    };

    // Dispatch cost matrix: dispatch[vehicle][route]
    std::vector<std::vector<double>> dispatch = {
        {8.0,  7.0,  9.0,  6.0},
        {5.0,  9.0,  7.0,  8.0},
        {6.0,  4.0,  3.0,  7.0},
        {9.0,  8.0,  6.0,  5.0}
    };

    SchedulingInstance inst = SchedulingInstance::fromVehiclesAndRoutes(vehicles, routes, dispatch);

    ScheduleResult greedyRes = greedySchedule(inst);
    ScheduleResult dpRes = dpSchedule(inst);

    std::string outPath = resolveDataDir() + "/vehicle_scheduling.csv";
    std::ofstream file(outPath);
    file << "Route,Passenger_Demand,Greedy_Vehicle,Greedy_Cost,DP_Vehicle,DP_Cost\n";
    for (size_t r = 0; r < routes.size(); ++r) {
        int gv = greedyRes.vehicleForRoute[r];
        int dv = dpRes.vehicleForRoute[r];
        double gc = (gv >= 0) ? inst.costMatrix[gv][r] : -1.0;
        double dc = (dv >= 0) ? inst.costMatrix[dv][r] : -1.0;
        file << r << "," << routes[r].passengerDemand << ","
             << gv << "," << gc << "," << dv << "," << dc << "\n";
    }
    file.close();

    std::cout << "Vehicle Scheduling Comparison (Identical Constraints):\n";
    std::cout << "  Greedy -> Feasible: " << (greedyRes.feasible ? "YES" : "NO")
              << ", Total Cost: " << greedyRes.totalCost
              << ", Avg Utilization: " << greedyRes.avgCapacityUtilization << "%\n";
    std::cout << "  DP     -> Feasible: " << (dpRes.feasible ? "YES" : "NO")
              << ", Total Cost: " << dpRes.totalCost
              << ", Avg Utilization: " << dpRes.avgCapacityUtilization << "%\n";
    if (greedyRes.feasible && dpRes.feasible) {
        std::cout << "  Cost Gap (Greedy - DP): " << (greedyRes.totalCost - dpRes.totalCost) << "\n";
    }
    std::cout << "Results saved to " << outPath << "\n";
    return 0;
}
