#include "../include/tsp.hpp"

#include <chrono>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <sstream>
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

static std::string formatTour(const std::vector<int>& tour) {
    std::ostringstream oss;
    for (size_t i = 0; i < tour.size(); ++i) {
        oss << tour[i] << (i + 1 < tour.size() ? "->" : "");
    }
    return oss.str();
}

int main(int argc, char* argv[]) {
    int n = 8;
    unsigned int seed = 42;
    if (argc >= 2) n = std::stoi(argv[1]);
    if (argc >= 3) seed = static_cast<unsigned int>(std::stoul(argv[2]));

    auto mat = generateEuclideanTSPMatrix(n, seed);

    auto t1 = std::chrono::high_resolution_clock::now();
    TSPResult exact = tspBranchAndBound(mat);
    auto t2 = std::chrono::high_resolution_clock::now();
    double exactMs = std::chrono::duration<double, std::milli>(t2 - t1).count();

    auto t3 = std::chrono::high_resolution_clock::now();
    TSPResult approx = tspNearestNeighbor(mat, 0);
    auto t4 = std::chrono::high_resolution_clock::now();
    double approxMs = std::chrono::duration<double, std::milli>(t4 - t3).count();

    double gap = computeApproximationGapPercent(approx.totalCost, exact.totalCost);

    std::string outPath = resolveDataDir() + "/tsp_output.csv";
    std::ofstream file(outPath);
    file << "Cities,Algorithm,Total_Cost,Time_ms,Nodes_Explored,Branches_Pruned,Approx_Gap_Percent,Tour\n";
    file << n << ",BranchAndBound," << exact.totalCost << "," << exactMs << ","
         << exact.nodesExplored << "," << exact.branchesPruned << ",0.0," << formatTour(exact.tour) << "\n";
    file << n << ",NearestNeighbor," << approx.totalCost << "," << approxMs << ","
         << approx.nodesExplored << ",0," << gap << "," << formatTour(approx.tour) << "\n";
    file.close();

    std::cout << "TSP (" << n << " cities) Comparison:\n";
    std::cout << "  Exact (Branch & Bound): cost=" << exact.totalCost
              << ", time=" << exactMs << " ms, pruned=" << exact.branchesPruned
              << ", tour=" << formatTour(exact.tour) << "\n";
    std::cout << "  Approx (Nearest Neighbor): cost=" << approx.totalCost
              << ", time=" << approxMs << " ms, gap=" << gap << "%"
              << ", tour=" << formatTour(approx.tour) << "\n";
    std::cout << "Results saved to " << outPath << "\n";
    return 0;
}
