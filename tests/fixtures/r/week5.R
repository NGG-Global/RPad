# Foundations of programming for empirical science
# Week 5
# assignment by < First Name > < Last Name >, id < 123456789 >

library(dplyr)
library(ggplot2)


#### MISSING VALUES ####

# 1. Load the data from last week
# (first upload data_updated.csv to the Colab files panel)
df = read.csv("data_updated.csv")

# 2. Add missing values in random rows
df$age[sample(nrow(df), 5)] = NA
df$iq[sample(nrow(df), 2)]  = NA

# 3. Count missing values
sum(is.na(df$age))
sum(is.na(df$iq))


#### DESCRIPTIVE STATISTICS ####

# 1. Age statistics, ignoring missing values
mean(df$age, na.rm = TRUE)
sd(df$age, na.rm = TRUE)
median(df$age, na.rm = TRUE)
min(df$age, na.rm = TRUE)
max(df$age, na.rm = TRUE)


#### LINEAR REGRESSION ####

# 1. Keep only rows without NA in age or iq
df_clean = df |>
  filter(!is.na(age), !is.na(iq))

# 2. Unstandardized regression: age predicts iq
model = lm(iq ~ age, data = df_clean)
coef(model)

# 3. Pearson correlation
cor(df_clean$age, df_clean$iq)


#### PLOT ####

# 1. Scatter plot of age and iq, axes cover the full range of each variable
# 2. Regression line added manually from the coefficients
ggplot(df_clean, aes(x = age, y = iq)) +
  geom_point() +
  geom_abline(intercept = coef(model)[1], slope = coef(model)[2], color = "red") +
  xlim(range(df_clean$age)) +
  ylim(range(df_clean$iq)) +
  labs(title = "IQ by age", x = "age", y = "iq")
