# Foundations of programming for empirical science
# Week 6
# assignment by < First Name > < Last Name >, id < 123456789 >


#### VECTORS AND MATRICES ####

# 1. Two vectors of 15 values
x1 = rnorm(15, mean = 50, sd = 10)
x2 = runif(15, min = 0, max = 100)

# 2. Combine them into a matrix (each vector is a column)
m = cbind(x1, x2)
print(m)

# 3. Print and change the value in row 4, column 2
print(m[4, 2])
m[4, 2] = 100
print(m)

# 4. The mean of each column and the sum of each row
print(colMeans(m))
print(rowSums(m))


#### LOOPS AND CONDITIONS ####

# 1. The larger of the two values in each row of m
row_max = c()
for (i in 1:15) {
  if (m[i, 1] > m[i, 2]) {
    row_max[i] = m[i, 1]
  } else {
    row_max[i] = m[i, 2]
  }
}
print(row_max)

# 2. The same test on a whole vector at once, without a loop
group = ifelse(x1 > 50, "high", "low")
print(group)


#### FUNCTIONS ####

# 1. Count the values of x above a threshold
count_above = function(x, threshold) {
  n = 0
  for (value in x) {
    if (value > threshold) {
      n = n + 1
    }
  }
  return(n)
}

# 2. Use the function
print(count_above(x2, 50))
print(count_above(x1, 60))
