# Foundations of programming for empirical science
# Week 4
# assignment by < First Name > < Last Name >, id < 123456789 >

library(dplyr)
library(ggplot2)


#### EDIT DATA ####

# 1. Load the data from last week and print parts of it
# (first upload data.csv to the Colab files panel)
df = read.csv("data.csv")

print(df$age)
print(df[5, ])

# 2. Update variables and cells
df = df |>
  select(-depression) |>
  slice(-c(60, 72))

print(df$age[10])
df$age[10] = 20
print(df$age[10])

# 3. Dimensions, median split and factors
print(dim(df))

df = df |>
  mutate(IQ_group = iq > median(iq))     # TRUE = above the median

df$gender = as.factor(df$gender)
print(levels(df$gender))

df_girls_high_iq = df |>
  filter(IQ_group == TRUE, gender == "female")


#### PRESENT DATA ####

# 1. Descriptive statistics
summary(df$age[df$IQ_group == TRUE])      # age, high IQ only
tapply(df$age, df$gender, summary)        # age, separately for each gender

summary(df_girls_high_iq)                 # the second data frame

# 2. Boxplot of anxiety by gender
ggplot(df, aes(x = gender, y = anxiety)) +
  geom_boxplot() +
  labs(title = "Anxiety by gender", x = "gender", y = "anxiety")

# 3. Save as CSV
write.csv(df, "data_updated.csv", row.names = FALSE)
# then download data_updated.csv from the Colab files panel
