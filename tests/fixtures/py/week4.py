# Foundations of programming for empirical science
# Week 4
# assignment by < First Name > < Last Name >, id < 123456789 >

import pandas as pd
import matplotlib.pyplot as plt


#### EDIT DATA ####

# 1. Load the data from last week and print parts of it
#    (Python counts rows from 0, so row 5 is iloc[4])
# (first upload data.csv to the Colab files panel)
df = pd.read_csv("data.csv")

print(df["age"])
print(df.iloc[4])

# 2. Update variables and cells
df = df.drop(columns=["depression"])
df = df.drop(index=[59, 71])              # rows 60 and 72
df = df.reset_index(drop=True)

print(df.loc[9, "age"])                   # row 10
df.loc[9, "age"] = 20
print(df.loc[9, "age"])

# 3. Dimensions, median split and categories
print(df.shape)

df["IQ_group"] = df["iq"] > df["iq"].median()     # True = above the median

df["gender"] = df["gender"].astype("category")
print(df["gender"].cat.categories)

df_girls_high_iq = df[(df["IQ_group"] == True) & (df["gender"] == "female")]


#### PRESENT DATA ####

# 1. Descriptive statistics
print(df[df["IQ_group"] == True]["age"].describe())     # age, high IQ only
print(df.groupby("gender", observed=True)["age"].describe())   # age, separately for each gender

print(df_girls_high_iq.describe(include="all"))         # the second data frame

# 2. Boxplot of anxiety by gender
df.boxplot(column="anxiety", by="gender")
plt.suptitle("")
plt.title("Anxiety by gender")
plt.xlabel("gender")
plt.ylabel("anxiety")
plt.show()

# 3. Save as CSV
df.to_csv("data_updated.csv", index=False)
# then download data_updated.csv from the Colab files panel
