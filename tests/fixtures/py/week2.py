# Foundations of programming for empirical science
# Week 2
# assignment by < First Name > < Last Name >, id < 123456789 >

import pandas as pd


#### CREATE DATAFRAME ####

# 1. Generate data
subj       = [1, 2, 3, 4, 5, 6]
gender     = ["male", "male", "female", "female", "female", "male"]
age        = [15, 29, 31, 28, 20, 35]
depression = [0, 1, 0, 0, 1, 1]

# 2. Combine into a data frame
df = pd.DataFrame({
    "subj": subj,
    "gender": gender,
    "age": age,
    "depression": depression
})
print(df)

# 3. Save data frame to CSV (index=False: do not save the row numbers as an extra column)
df.to_csv("data.csv", index=False)
