/**
 * AUTO-DOC NEURAL SNIPPET ENGINE — V4
 * Architecture:
 *   - Each snippet has: name, description, category, required headers, and body code
 *   - Headers are NEVER embedded in snippet body — injected separately at top of file
 *   - `hasMain` flag prevents duplicate main() insertion
 *   - Injection engine decides WHERE to insert based on snippet type
 */

export const CPP_SNIPPETS = [
  // ─── BOILERPLATE ──────────────────────────────────────────
  {
    id: "boilerplate_hello",
    title: "Standard Boilerplate",
    category: "BOILERPLATE",
    description: "Essential C++ starter with iostream and main function",
    headers: ["#include <iostream>"],
    uses_namespace: true,
    hasMain: true,
    code: `int main() {\n    std::cout << "Hello, Developer!" << std::endl;\n    return 0;\n}`,
  },
  {
    id: "boilerplate_competitive",
    title: "Competitive Programming",
    category: "BOILERPLATE",
    description: "All common headers + fast I/O setup",
    headers: ["#include <bits/stdc++.h>"],
    uses_namespace: true,
    hasMain: true,
    code: `int main() {\n    ios_base::sync_with_stdio(false);\n    cin.tie(NULL);\n\n    // Your code here\n\n    return 0;\n}`,
  },

  // ─── CONTROL FLOW ─────────────────────────────────────────
  {
    id: "flow_for_loop",
    title: "For Loop (N)",
    category: "CONTROL_FLOW",
    description: "Standard N-iteration for loop",
    headers: [],
    uses_namespace: false,
    hasMain: false,
    code: `for (int i = 0; i < n; i++) {\n    // body\n}`,
  },
  {
    id: "flow_while_loop",
    title: "While Loop",
    category: "CONTROL_FLOW",
    description: "While loop with condition",
    headers: [],
    uses_namespace: false,
    hasMain: false,
    code: `while (condition) {\n    // body\n}`,
  },
  {
    id: "flow_for_range",
    title: "Range-Based For",
    category: "CONTROL_FLOW",
    description: "Modern C++11 range-based for loop",
    headers: [],
    uses_namespace: false,
    hasMain: false,
    code: `for (auto& element : container) {\n    // process element\n}`,
  },
  {
    id: "flow_switch_case",
    title: "Switch-Case",
    category: "CONTROL_FLOW",
    description: "Switch statement with default",
    headers: [],
    uses_namespace: false,
    hasMain: false,
    code: `switch (value) {\n    case 1:\n        break;\n    case 2:\n        break;\n    default:\n        break;\n}`,
  },

  // ─── STL ──────────────────────────────────────────────────
  {
    id: "stl_vector",
    title: "Vector Operations",
    category: "STL",
    description: "Declare, fill, iterate a vector",
    headers: ["#include <vector>", "#include <iostream>"],
    uses_namespace: true,
    hasMain: false,
    code: `std::vector<int> v = {1, 2, 3, 4, 5};\nfor (auto& x : v) {\n    std::cout << x << " ";\n}\nstd::cout << std::endl;`,
  },
  {
    id: "stl_map",
    title: "Map (Dictionary)",
    category: "STL",
    description: "std::map with insert and iterate",
    headers: ["#include <map>", "#include <iostream>"],
    uses_namespace: true,
    hasMain: false,
    code: `std::map<std::string, int> mp;\nmp["alpha"] = 1;\nmp["beta"] = 2;\nfor (auto& [key, val] : mp) {\n    std::cout << key << ": " << val << std::endl;\n}`,
  },
  {
    id: "stl_sort",
    title: "Sort Vector",
    category: "STL",
    description: "Sort a vector ascending/descending",
    headers: ["#include <algorithm>", "#include <vector>"],
    uses_namespace: true,
    hasMain: false,
    code: `// Ascending\nstd::sort(v.begin(), v.end());\n// Descending\nstd::sort(v.begin(), v.end(), std::greater<int>());`,
  },

  // ─── ALGORITHMS ───────────────────────────────────────────
  {
    id: "algo_binary_search",
    title: "Binary Search",
    category: "ALGORITHM",
    description: "O(log n) search on sorted array — returns index or -1",
    headers: ["#include <vector>"],
    uses_namespace: true,
    hasMain: false,
    code: `int binarySearch(const std::vector<int>& arr, int target) {\n    int low = 0, high = (int)arr.size() - 1;\n    while (low <= high) {\n        int mid = low + (high - low) / 2;\n        if (arr[mid] == target) return mid;\n        if (arr[mid] < target) low = mid + 1;\n        else high = mid - 1;\n    }\n    return -1; // not found\n}`,
  },
  {
    id: "algo_bubble_sort",
    title: "Bubble Sort",
    category: "ALGORITHM",
    description: "O(n²) in-place sorting algorithm",
    headers: [],
    uses_namespace: false,
    hasMain: false,
    code: `void bubbleSort(int arr[], int n) {\n    for (int i = 0; i < n - 1; i++) {\n        for (int j = 0; j < n - i - 1; j++) {\n            if (arr[j] > arr[j + 1])\n                std::swap(arr[j], arr[j + 1]);\n        }\n    }\n}`,
  },
  {
    id: "algo_quicksort",
    title: "Quick Sort",
    category: "ALGORITHM",
    description: "O(n log n) average recursive quicksort",
    headers: [],
    uses_namespace: false,
    hasMain: false,
    code: `int partition(int arr[], int low, int high) {\n    int pivot = arr[high], i = low - 1;\n    for (int j = low; j < high; j++)\n        if (arr[j] <= pivot) std::swap(arr[++i], arr[j]);\n    std::swap(arr[i + 1], arr[high]);\n    return i + 1;\n}\n\nvoid quickSort(int arr[], int low, int high) {\n    if (low < high) {\n        int pi = partition(arr, low, high);\n        quickSort(arr, low, pi - 1);\n        quickSort(arr, pi + 1, high);\n    }\n}`,
  },

  // ─── OOP ──────────────────────────────────────────────────
  {
    id: "oop_class",
    title: "Class Template",
    category: "OOP",
    description: "Class with constructor, destructor, and member function",
    headers: ["#include <iostream>"],
    uses_namespace: false,
    hasMain: false,
    code: `class MyClass {\nprivate:\n    int data;\npublic:\n    MyClass(int val) : data(val) {}\n    ~MyClass() {}\n    void display() const {\n        std::cout << "Data: " << data << std::endl;\n    }\n};`,
  },
  {
    id: "oop_linked_list_node",
    title: "Linked List Node",
    category: "OOP",
    description: "Node struct for singly linked list",
    headers: [],
    uses_namespace: false,
    hasMain: false,
    code: `struct Node {\n    int data;\n    Node* next;\n    Node(int val) : data(val), next(nullptr) {}\n};`,
  },

  // ─── DYNAMIC PROGRAMMING ──────────────────────────────────
  {
    id: "dp_fibonacci",
    title: "DP Fibonacci",
    category: "DYNAMIC_PROG",
    description: "O(n) bottom-up Fibonacci with memoization",
    headers: ["#include <vector>"],
    uses_namespace: true,
    hasMain: false,
    code: `int fibonacci(int n) {\n    if (n <= 1) return n;\n    std::vector<int> dp(n + 1);\n    dp[0] = 0; dp[1] = 1;\n    for (int i = 2; i <= n; i++)\n        dp[i] = dp[i - 1] + dp[i - 2];\n    return dp[n];\n}`,
  },

  // ─── MODERN C++ ───────────────────────────────────────────
  {
    id: "modern_lambda",
    title: "Lambda Function",
    category: "MODERN_CPP",
    description: "C++11 lambda with capture by value and reference",
    headers: ["#include <functional>"],
    uses_namespace: false,
    hasMain: false,
    code: `// Capture by value\nauto addByValue = [x](int y) { return x + y; };\n// Capture by reference\nauto addByRef = [&x](int y) { return x + y; };\n// Generic lambda (C++14)\nauto multiply = [](auto a, auto b) { return a * b; };`,
  },
  {
    id: "modern_smart_ptr",
    title: "Smart Pointer",
    category: "MODERN_CPP",
    description: "Memory-safe unique_ptr and shared_ptr",
    headers: ["#include <memory>"],
    uses_namespace: true,
    hasMain: false,
    code: `// Unique ownership\nstd::unique_ptr<int> uptr = std::make_unique<int>(42);\n// Shared ownership\nstd::shared_ptr<int> sptr = std::make_shared<int>(42);\nstd::cout << *uptr << " " << *sptr << std::endl;`,
  },
];
