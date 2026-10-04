# Codeoscope — Demo Code (Python / Java / C)

Copy each block into the Codeoscope editor for your demo. All three are fully
traceable: correct line highlighting, live variables/arrays, and per-step output.

---

## 1. Python — sum, average & Fibonacci

```python
# Python demo
numbers = [12, 7, 19, 5]
total = 0
for num in numbers:
    total = total + num
average = total / len(numbers)
print("sum =", total)
print("average =", average)

n = 6
a = 0
b = 1
for i in range(n):
    print(a, end=" ")
    temp = a
    a = b
    b = temp + b
print()
print("done")
```

---

## 2. Java — arrays, loops, 2D grid, string handling

```java
public class Main {
  public static int sumArray(int[] arr) {
    int total = 0;
    for (int v : arr) {
      total = total + v;
    }
    return total;
  }

  public static void main(String[] args) {
    int[] data = {12, 7, 3, 19, 5, 8};
    int sum = sumArray(data);

    int max = data[0];
    for (int i = 1; i < data.length; i++) {
      if (data[i] > max) {
        max = data[i];
      }
    }

    String name = "codeoscope";
    int vowels = 0;
    for (int i = 0; i < name.length(); i++) {
      char ch = name.charAt(i);
      if (ch == 'a' || ch == 'e' || ch == 'i' || ch == 'o' || ch == 'u') {
        vowels++;
      }
    }

    int[][] grid = {{1, 2}, {3, 4}, {5, 6}};
    for (int r = 0; r < grid.length; r++) {
      for (int c = 0; c < grid[r].length; c++) {
        sum = sum + grid[r][c];
      }
    }

    System.out.println("SUM:    " + sum);
    System.out.println("MAX:    " + max);
    System.out.println("VOWELS: " + vowels);
  }
}
```

Expected output:

```
SUM:    75
MAX:    19
VOWELS: 4
```

---

## 3. C — same logic in C (arrays, strings, 2D grid)

```c
#include <stdio.h>
#include <string.h>

int sumArray(int arr[], int n) {
  int total = 0;
  for (int i = 0; i < n; i++) {
    total = total + arr[i];
  }
  return total;
}

int main() {
  int data[6] = {12, 7, 3, 19, 5, 8};
  int n = 6;
  int sum = sumArray(data, n);
  int max = data[0];

  for (int i = 1; i < n; i++) {
    if (data[i] > max) {
      max = data[i];
    }
  }

  char word[20] = "codeoscope";
  int vowels = 0;
  for (int i = 0; i < (int)strlen(word); i++) {
    char ch = word[i];
    if (ch == 'a' || ch == 'e' || ch == 'i' || ch == 'o' || ch == 'u') {
      vowels++;
    }
  }

  int grid[3][2] = {{1, 2}, {3, 4}, {5, 6}};
  for (int r = 0; r < 3; r++) {
    for (int c = 0; c < 2; c++) {
      sum = sum + grid[r][c];
    }
  }

  printf("SUM:    %d\n", sum);
  printf("MAX:    %d\n", max);
  printf("VOWELS: %d\n", vowels);
  return 0;
}
```

Expected output:

```
SUM:    75
MAX:    19
VOWELS: 4
```

> Tip: run **Dry Run** to see variables change row-by-row, or **Visualize** to
> step through line-by-line with the output appearing only when it is printed.