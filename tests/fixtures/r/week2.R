# Foundations of programming for empirical science
# Week 2
# assignment by < First Name > < Last Name >, id < 123456789 >


#### CREATE DATAFRAME ####

# 1. Generate data
subj       = c(1, 2, 3, 4, 5, 6)
gender     = c("male", "male", "female", "female", "female", "male")
age        = c(15, 29, 31, 28, 20, 35)
depression = c(0, 1, 0, 0, 1, 1)

# 2. Combine into a data frame
df = data.frame(
  subj       = subj,
  gender     = gender,
  age        = age,
  depression = depression
)
print(df)

# 3. Save data frame to CSV
write.csv(df, "data.csv", row.names = FALSE)
