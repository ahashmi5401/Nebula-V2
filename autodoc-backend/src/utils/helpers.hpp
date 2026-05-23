#pragma once
#include <chrono>
#include <random>
#include <sstream>
#include <string>

#ifdef _WIN32
#include <process.h>
#else
#include <unistd.h>
#endif

/**
 * Generates a collision-resistant unique ID using timestamp + PID + random.
 */
inline std::string generateRobustId() {
    static std::random_device rd;
    static std::mt19937_64 gen(rd());
    std::uniform_int_distribution<uint64_t> dist;

    auto now = std::chrono::system_clock::now().time_since_epoch().count();
    uint64_t rnd = dist(gen);

    std::stringstream ss;
#ifdef _WIN32
    ss << std::hex << now << "_" << _getpid() << "_" << rnd;
#else
    ss << std::hex << now << "_" << getpid() << "_" << rnd;
#endif
    return ss.str();
}

inline std::string quote(const std::string& s) {
    return "\"" + s + "\"";
}
