# Foundations of programming for empirical science
# Week 3
# assignment by < First Name > < Last Name >, id < 123456789 >


#### CREATE DATA FRAME ####

# 1. Generate vectors
n_subjects = 100
subject    = seq(1, n_subjects, by = 1)
age        = sample(seq(15, 40), n_subjects, replace = TRUE)          # discrete uniform, 15 to 40
gender     = sample(c("female", "male"), n_subjects, replace = TRUE)  # equal chance
iq         = rnorm(n_subjects, mean = 100, sd = 15)
depression = rbinom(n_subjects, size = 1, prob = 0.15)                # Bernoulli
anxiety    = runif(n_subjects, min = 0, max = 100)

# 2. Combine vectors into a data frame and save it
df = data.frame(subject, age, gender, iq, depression, anxiety)

write.csv(df, "data.csv", row.names = FALSE)
# then download data.csv from the Colab files panel


#### DATA SUMMARY ####

# 1. Descriptive statistics for age
print(mean(df$age))
print(sd(df$age))
print(median(df$age))
print(min(df$age))
print(max(df$age))

# 2. Summary table for the whole data frame
summary(df)

# 3. Histogram of age
hist(df$age, main = "Histogram of age", xlab = "age")
