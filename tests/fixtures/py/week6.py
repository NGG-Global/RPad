# Foundations of programming for empirical science
# Week 6
# assignment by < First Name > < Last Name >, id < 123456789 >

import numpy as np


#### VECTORS AND MATRICES ####

# 1. Two vectors of 15 values
x1 = np.random.normal(loc=50, scale=10, size=15)
x2 = np.random.uniform(low=0, high=100, size=15)

# 2. Combine them into a matrix (each vector is a column)
m = np.column_stack((x1, x2))
print(m)

# 3. Print and change the value in row 4, column 2 (Python counts from 0)
print(m[3, 1])
m[3, 1] = 100
print(m)

# 4. The mean of each column (axis=0) and the sum of each row (axis=1)
print(m.mean(axis=0))
print(m.sum(axis=1))


#### LOOPS AND CONDITIONS ####

# 1. The larger of the two values in each row of m
row_max = []
for i in range(15):
    if m[i, 0] > m[i, 1]:
        row_max.append(m[i, 0])
    else:
        row_max.append(m[i, 1])
row_max = np.array(row_max)
print(row_max)

# 2. The same test on a whole vector at once, without a loop
group = np.where(x1 > 50, "high", "low")
print(group)


#### FUNCTIONS ####

# 1. Count the values of x above a threshold
def count_above(x, threshold):
    n = 0
    for value in x:
        if value > threshold:
            n = n + 1
    return n

# 2. Use the function
print(count_above(x2, 50))
print(count_above(x1, 60))
