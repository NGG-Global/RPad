# Foundations of programming for empirical science
# Week 7 - code from the course book (Python units 5.6-5.9)
# Not an official assignment solution: the published week 7 page has no Python solution yet.

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns


#### DATA ####

np.random.seed(1)
df = pd.DataFrame({
    "group": np.repeat(["control", "treatment"], 40),
    "gender": np.tile(["female", "male"], 40),
    "score": np.concatenate([np.random.normal(50, 10, 40), np.random.normal(60, 10, 40)])
})


#### TWO PANELS ####

fig, axes = plt.subplots(1, 2, figsize=(10, 4))

sns.barplot(data=df, x="group", y="score", errorbar="se", ax=axes[0])
axes[0].set_title("Score by group")
axes[0].set_ylim(0, 75)
axes[0].text(1, 66, "Highest mean", ha="center")

sns.boxplot(data=df, x="group", y="score", hue="gender", ax=axes[1])
axes[1].set_title("Score by group and gender")

fig.suptitle("My first figure")
fig.tight_layout()
fig.savefig("my_figure.png", dpi=300)
fig.savefig("my_figure.pdf")
plt.show()
