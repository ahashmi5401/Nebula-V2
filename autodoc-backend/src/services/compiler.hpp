#pragma once
#include <array>
#include <cstdio>
#include <functional>
#include <string>
#include "utils/json_helpers.hpp"

#ifdef _WIN32
    #include <windows.h>
    #include <process.h>
    static const std::string EXE_EXT = ".exe";
#else
    #include <sys/wait.h>
    #include <unistd.h>
    #include <signal.h>
    static const std::string EXE_EXT = "";
#endif

#include <iostream>
#include <chrono>
#include <thread>
#include <vector>

static const std::string LOCKED_COMPILER_PATH = "g++";
static const std::string LOCKED_COMPILE_FLAGS = "-std=c++17 -O0 -Wall -Wextra";

/**
 * Decodes POSIX wait status into a meaningful exit code or signal number.
 */
inline int decodeStatus(int status) {
#ifndef _WIN32
    if (WIFEXITED(status))   return WEXITSTATUS(status);
    if (WIFSIGNALED(status)) return 128 + WTERMSIG(status);
#endif
    return status;
}

#ifdef _WIN32
/**
 * Windows-specific robust process execution with timeout and output capture.
 */
inline int runCommandWindows(const std::string& cmd, int timeoutSeconds, std::function<void(const std::string&)> onOutput, std::function<void(HANDLE)> onProcessStarted = nullptr) {
    HANDLE hJob = CreateJobObject(NULL, NULL);
    if (hJob) {
        JOBOBJECT_EXTENDED_LIMIT_INFORMATION jeli = {0};
        // 1. Kill all processes when job handle is closed
        // 2. Limit total memory to 128MB
        // 3. Limit per-process CPU time to timeoutSeconds
        // 4. Prevent spawning more processes (fork-bomb protection)
        jeli.BasicLimitInformation.LimitFlags = 
            JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | 
            JOB_OBJECT_LIMIT_JOB_MEMORY | 
            JOB_OBJECT_LIMIT_PROCESS_TIME |
            JOB_OBJECT_LIMIT_ACTIVE_PROCESS;
            
        jeli.JobMemoryLimit = 512 * 1024 * 1024; // 512MB (Fixes "Not enough quota" for g++)
        jeli.BasicLimitInformation.PerProcessUserTimeLimit.QuadPart = (ULONGLONG)timeoutSeconds * 10000000; // 100ns units
        jeli.BasicLimitInformation.ActiveProcessLimit = 4; // Allow g++ to spawn helpers like cc1plus.exe

        SetInformationJobObject(hJob, JobObjectExtendedLimitInformation, &jeli, sizeof(jeli));
    } else {
        std::cerr << "[ProcessRunner] Failed to create job object. Error: " << GetLastError() << std::endl;
    }

    HANDLE hChildStd_OUT_Rd = NULL;
    HANDLE hChildStd_OUT_Wr = NULL;
    HANDLE hChildStd_IN_Rd = NULL;
    HANDLE hChildStd_IN_Wr = NULL;

    SECURITY_ATTRIBUTES saAttr;
    saAttr.nLength = sizeof(SECURITY_ATTRIBUTES);
    saAttr.bInheritHandle = TRUE;
    saAttr.lpSecurityDescriptor = NULL;

    // Output pipe
    if (!CreatePipe(&hChildStd_OUT_Rd, &hChildStd_OUT_Wr, &saAttr, 0)) {
        onOutput("System Error: Failed to create output pipe.");
        if (hJob) CloseHandle(hJob);
        return -1;
    }
    SetHandleInformation(hChildStd_OUT_Rd, HANDLE_FLAG_INHERIT, 0);

    // Input pipe
    if (!CreatePipe(&hChildStd_IN_Rd, &hChildStd_IN_Wr, &saAttr, 0)) {
        onOutput("System Error: Failed to create input pipe.");
        CloseHandle(hChildStd_OUT_Rd);
        CloseHandle(hChildStd_OUT_Wr);
        if (hJob) CloseHandle(hJob);
        return -1;
    }
    SetHandleInformation(hChildStd_IN_Wr, HANDLE_FLAG_INHERIT, 0);

    PROCESS_INFORMATION piProcInfo;
    STARTUPINFO siStartInfo;
    ZeroMemory(&piProcInfo, sizeof(PROCESS_INFORMATION));
    ZeroMemory(&siStartInfo, sizeof(STARTUPINFO));
    siStartInfo.cb = sizeof(STARTUPINFO);
    siStartInfo.hStdError = hChildStd_OUT_Wr;
    siStartInfo.hStdOutput = hChildStd_OUT_Wr;
    siStartInfo.hStdInput = hChildStd_IN_Rd;
    siStartInfo.dwFlags |= STARTF_USESTDHANDLES;

    std::string fullCmd = "cmd.exe /c " + cmd;
    std::vector<char> cmdVec(fullCmd.begin(), fullCmd.end());
    cmdVec.push_back('\0');

    if (!CreateProcessA(NULL, cmdVec.data(), NULL, NULL, TRUE, CREATE_SUSPENDED, NULL, NULL, &siStartInfo, &piProcInfo)) {
        onOutput("System Error: CreateProcess failed.");
        CloseHandle(hChildStd_OUT_Rd);
        CloseHandle(hChildStd_OUT_Wr);
        CloseHandle(hChildStd_IN_Rd);
        CloseHandle(hChildStd_IN_Wr);
        if (hJob) CloseHandle(hJob);
        return -1;
    }

    if (hJob) AssignProcessToJobObject(hJob, piProcInfo.hProcess);
    ResumeThread(piProcInfo.hThread);

    // Close the ends we don't need in the parent
    CloseHandle(hChildStd_OUT_Wr);
    CloseHandle(hChildStd_IN_Rd);

    // Start reader thread
    std::thread readerThread([&]() {
        char buf[4096];
        DWORD dwRead;
        while (ReadFile(hChildStd_OUT_Rd, buf, sizeof(buf) - 1, &dwRead, NULL) && dwRead > 0) {
            buf[dwRead] = '\0';
            onOutput(buf);
        }
    });

    // Provide a way to write to stdin if a callback was provided
    if (onProcessStarted) {
        onProcessStarted(hChildStd_IN_Wr);
    }

    DWORD waitResult = WaitForSingleObject(piProcInfo.hProcess, timeoutSeconds * 1000);
    bool timedOut = (waitResult == WAIT_TIMEOUT);
    
    if (timedOut) {
        if (hJob) TerminateJobObject(hJob, 124);
        else TerminateProcess(piProcInfo.hProcess, 124);
    }

    DWORD exitCode = 0;
    GetExitCodeProcess(piProcInfo.hProcess, &exitCode);

    // Cleanup
    CloseHandle(hChildStd_IN_Wr); // This will signal EOF to the child if it's waiting for input
    CloseHandle(piProcInfo.hProcess);
    CloseHandle(piProcInfo.hThread);
    CloseHandle(hChildStd_OUT_Rd);
    if (hJob) CloseHandle(hJob);

    if (readerThread.joinable()) readerThread.join();

    return timedOut ? 124 : static_cast<int>(exitCode);
}
#endif

/**
 * Runs a shell command with timeout and streams output.
 */
inline int runCommandStreaming(const std::string& cmd, std::function<void(const std::string&)> onOutput, int timeoutSeconds = 30, std::function<void(HANDLE)> onProcessStarted = nullptr) {
#ifdef _WIN32
    return runCommandWindows(cmd, timeoutSeconds, onOutput, onProcessStarted);
#else
    // Linux implementation using 'timeout' utility
    std::string timedCmd = "timeout -k 1 " + std::to_string(timeoutSeconds) + "s " + cmd + " 2>&1";
    FILE* pipe = popen(timedCmd.c_str(), "r");
    if (!pipe) return -1;

    char buffer[512];
    while (fgets(buffer, sizeof(buffer), pipe)) {
        onOutput(buffer);
    }
    int status = pclose(pipe);
    return decodeStatus(status);
#endif
}

/**
 * Legacy wrapper for non-streaming capture.
 */
inline std::string runCommand(const std::string& cmd, int& waitStatus, int timeoutSeconds = 30) {
    std::string output;
    const size_t MAX_OUTPUT_SIZE = 1024 * 1024; // 1MB cap
    bool capReached = false;

    waitStatus = runCommandStreaming(cmd, [&](const std::string& line) {
        if (output.size() < MAX_OUTPUT_SIZE) {
            output += line;
            if (output.size() >= MAX_OUTPUT_SIZE) {
                output += "\n[Output truncated due to size limit]";
                capReached = true;
            }
        }
    }, timeoutSeconds);
    
    return sanitizeUtf8(output);
}

