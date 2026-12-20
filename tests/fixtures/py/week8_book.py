# Foundations of programming for empirical science
# Week 8 - code from the course book (Python units 6.3-6.5)
# Not an official assignment solution: the published week 8 page has no Python solution yet.

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf
import seaborn as sns
import matplotlib.pyplot as plt


#### DATA ####

np.random.seed(1)
df = pd.DataFrame({
    "sleep": np.random.normal(7, 1, 100),
    "stress": np.random.normal(50, 10, 100),
    "group": np.repeat(["control", "treatment"], 50)
})
df["mood"] = (20 + 4 * df["sleep"] - 0.3 * df["stress"]
              + np.where(df["group"] == "treatment", 5, 0)
              + np.random.normal(0, 5, 100))


#### REGRESSION ####

model = smf.ols("mood ~ sleep", data=df).fit()
print(model.summary())

# Dichotomous predictor: the first category is the reference group
df["group"] = pd.Categorical(df["group"], categories=["control", "treatment"])
print(df["group"].cat.categories)

model_group = smf.ols("mood ~ group", data=df).fit()
print(model_group.summary())
print(df.groupby("group", observed=True)["mood"].mean())


#### PLOT ####

sns.regplot(data=df, x="sleep", y="mood")
plt.title("Mood by sleep")
plt.show()
