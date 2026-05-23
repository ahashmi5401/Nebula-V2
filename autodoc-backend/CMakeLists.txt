cmake_minimum_required(VERSION 3.15)
project(AutoDocEngine)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

include(FetchContent)

if(POLICY CMP0135)
    cmake_policy(SET CMP0135 NEW)
endif()

# Disable Crow extras
set(CROW_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(CROW_BUILD_TESTS    OFF CACHE BOOL "" FORCE)

# ---- Fetch ASIO ----
FetchContent_Declare(
    asio
    URL https://github.com/chriskohlhoff/asio/archive/refs/tags/asio-1-30-2.tar.gz
    DOWNLOAD_EXTRACT_TIMESTAMP TRUE
)
FetchContent_GetProperties(asio)
if(NOT asio_POPULATED)
    FetchContent_Populate(asio)
endif()
set(ASIO_INCLUDE_DIR "${asio_SOURCE_DIR}/asio/include" CACHE PATH "" FORCE)

# ---- Fetch Crow ----
FetchContent_Declare(
    crow
    GIT_REPOSITORY https://github.com/CrowCPP/Crow.git
    GIT_TAG        master
)
FetchContent_MakeAvailable(crow)

# ---- Fetch ghc::filesystem ----
FetchContent_Declare(
    ghc_filesystem
    GIT_REPOSITORY https://github.com/gulrak/filesystem.git
    GIT_TAG        v1.5.14
)
FetchContent_MakeAvailable(ghc_filesystem)

# ---- Executable ----
add_executable(auto_doc_engine main.cpp)

target_include_directories(auto_doc_engine PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/src
    ${crow_SOURCE_DIR}/include
    ${asio_SOURCE_DIR}/asio/include
)

target_link_libraries(auto_doc_engine PRIVATE Crow::Crow ghc_filesystem)

if(WIN32)
    target_link_libraries(auto_doc_engine PRIVATE ws2_32 mswsock)
endif()

if(UNIX)
    target_link_libraries(auto_doc_engine PRIVATE pthread)
endif()