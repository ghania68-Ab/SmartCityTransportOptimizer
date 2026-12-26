cmake_minimum_required(VERSION 3.14)
project(SmartCityTransportOptimizer LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(MSVC)
    add_compile_options(/W4 /O2)
else()
    add_compile_options(-Wall -Wextra -O2)
endif()

include_directories(${CMAKE_CURRENT_SOURCE_DIR}/include)

add_executable(optimizer src/main.cpp)
add_executable(benchmark src/benchmark.cpp)
add_executable(bfs src/bfs.cpp)
add_executable(dfs src/dfs.cpp)
add_executable(dijkstra src/dijkstra.cpp)
add_executable(astar src/astar.cpp)
add_executable(dynamic_routing src/dynamic_routing.cpp)
add_executable(vehicle_scheduling src/vehicle_Scheduling.cpp)
add_executable(tsp src/tsp.cpp)

enable_testing()
add_executable(test_all ../tests/test_all.cpp)
add_test(NAME SmartCityUnitTests COMMAND test_all)
