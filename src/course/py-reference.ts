/**
 * Python command reference for the course "Foundations of programming for
 * empirical science" (TAU, School of Psychological Sciences).
 *
 * Sources, checked against the published site:
 * - the course command list (commands.html, Python section),
 * - the Python book (book.html, units py1-1 … py8-2; the week of each unit is
 *   the site's own data-w value),
 * - the code-management book for the Colab commands (code4-1, code4-8),
 * - the published weekly Python solutions (weeks 2-6).
 *
 * Every example is self-contained and is executed against the real Python
 * engine in tests/integration-py/reference.test.ts.
 */
import type { RefEntry, RefTopic } from './reference';

export const PY_COURSE_BASE = 'https://nitzanshahar.github.io/general-code-course-psy-tau/';

const U = (unit: string) => `book.html#py${unit.replace('.', '-')}`;
const C = (unit: string) => `book.html#code${unit.replace('.', '-')}`;
const W = (n: number) => `week-${n}.html`;

/** A small data frame in the shape of the weekly assignments. */
const DF = `import pandas as pd
df = pd.DataFrame({
    "age": [21, 25, 30, 22, 27, 35],
    "gender": ["female", "male", "female", "male", "female", "male"],
    "iq": [100, 115, 98, 120, 105, 110]
})`;

export const PY_REFERENCE: RefTopic[] = [
  {
    id: 'py-basics',
    titleHe: 'יסודות: הדפסה, משתנים וסוגים',
    titleEn: 'Basics: printing, variables and types',
    week: 2,
    entries: [
      { fn: '# comments', syntax: '#### TITLE ####\n# 1. subtitle', he: 'הערות מתחילות ב-#. בקורס מחלקים סקריפט לחלקים עם כותרת בין #### לבין ####, ומתחתיה כותרות משנה ממוספרות.', en: 'Comments start with #. The course splits scripts into #### TITLE #### sections with numbered sub-headings.', example: '#### CREATE DATA ####\n\n# 1. Generate data\nx = 10\nprint(x)', unit: '1.3', week: 2, link: U('1.3') },
      { fn: 'print()', syntax: 'print(x)', he: 'מדפיס ערך לקונסולה. אפשר להדפיס כמה ערכים בפקודה אחת, מופרדים בפסיקים.', en: 'Prints a value to the console. Several values can be printed at once, separated by commas.', example: 'x = "hello world"\nprint(x)\nprint("mean:", 3.5)', unit: '1.4', week: 2, link: U('1.4') },
      { fn: '= (assignment)', syntax: 'x = 10', he: 'השמה: שומרת ערך במשתנה. פעולות חשבון: + - * / ו-** (חזקה).', en: 'Assignment stores a value in a variable. Arithmetic: + - * / and ** (power).', example: 'x = 1\nx = x + 5\nx = x - 2\nx = 2 * x\nx = x / 3\nprint(x)\nprint(2 ** 3)', unit: '2.2', week: 2, link: U('2.2') },
      { fn: 'type()', syntax: 'type(x)', he: 'מחזיר את סוג האובייקט: int (מספר שלם), float (מספר עשרוני), str (מחרוזת), bool (לוגי).', en: 'Returns the type of an object: int, float, str, bool.', example: 'print(type(5))\nprint(type(5.5))\nprint(type("hello"))\nprint(type(True))', unit: '2.1', week: 2, link: U('2.1') },
      { fn: 'str', syntax: 'x = "text"', he: 'מחרוזת (string) נכתבת בין גרשיים כפולים או בודדים.', en: 'A string is written between double or single quotes.', example: 'x = "hello world"\nprint(x)\nprint(type(x))', unit: '2.3', week: 2, link: U('2.3') },
      { fn: 'True / False', syntax: 'x > 5; x == 2; x != 2', he: 'ערך לוגי (bool). השוואות: > < == !=. חיבור תנאים: and / or, ובסדרות של pandas ו-numpy: & / | עם סוגריים סביב כל תנאי.', en: 'Boolean values. Comparisons: > < == !=. Combine with and / or, or with & / | (each condition in parentheses) on pandas and numpy objects.', example: 'x = 7\nprint(x > 5)\nprint(x == 2)\nprint(x > 5 and x < 10)\nprint(True + True)', unit: '2.5', week: 4, link: U('2.5') },
      { fn: 'None', syntax: 'x = None', he: 'None מייצג "אין ערך" בפייתון הבסיסי. בטבלאות ובמערכים מספריים ערך חסר הוא np.nan.', en: 'None means "no value" in plain Python. In numeric arrays and data frames a missing value is np.nan.', example: 'import numpy as np\nx = None\nprint(x is None)\nprint(type(np.nan))', unit: '3.8', week: 5, link: U('3.8') },
    ],
  },
  {
    id: 'py-lists',
    titleHe: 'רשימות ומילונים',
    titleEn: 'Lists and dictionaries',
    week: 2,
    entries: [
      { fn: '[ ] list', syntax: 'x = [1, 2, 3]', he: 'רשימה: אוסף ערכים לפי סדר, וגם מסוגים שונים. האינדקס מתחיל ב-0.', en: 'A list is an ordered collection; values may have different types. Indexing starts at 0.', example: 'ages = [21, 25, 30]\nprint(ages[0])\nmixed = [1, "a", True]\nprint(mixed)', unit: '3.1', week: 2, link: U('3.1') },
      { fn: 'list.append()', syntax: 'x.append(value)', he: 'מוסיף ערך לסוף הרשימה (משנה את הרשימה עצמה).', en: 'Adds a value to the end of the list (changes the list in place).', example: 'ages = [21, 25, 30]\nages.append(40)\nprint(ages)', unit: '3.2', week: 2, link: U('3.2') },
      { fn: 'len()', syntax: 'len(x)', he: 'מספר האיברים ברשימה, במחרוזת או במילון.', en: 'Number of items in a list, string or dictionary.', example: 'ages = [21, 25, 30]\nprint(len(ages))\nprint(len("hello"))', unit: '3.2', week: 2, link: U('3.2') },
      { fn: 'x[start:stop]', syntax: 'x[1:3]', he: 'חיתוך (slicing): מהאינדקס start עד stop, לא כולל stop.', en: 'Slicing: from index start up to, but not including, stop.', example: 'x = [10, 20, 30, 40, 50]\nprint(x[1:3])\nprint(x[-1])', unit: '3.2', week: 2, link: U('3.2') },
      { fn: '{ } dict', syntax: 'd = {"key": value}', he: 'מילון: זוגות של מפתח וערך. ניגשים לערך לפי המפתח. כך גם בונים DataFrame.', en: 'A dictionary maps keys to values; values are accessed by key. Data frames are built from dictionaries.', example: 'subject = {"name": "Dana", "age": 21}\nprint(subject["age"])\nsubject["age"] = 22\nprint(subject)', unit: '3.3', week: 2, link: U('3.3') },
      { fn: 'range()', syntax: 'range(start, stop, step)', he: 'רצף מספרים שלמים מ-start עד stop (לא כולל). משמש בעיקר בלולאות.', en: 'A sequence of integers from start up to, not including, stop. Mostly used in loops.', example: 'print(list(range(5)))\nprint(list(range(1, 11)))\nprint(list(range(0, 20, 5)))', unit: '7.1', week: 6, link: U('7.1') },
    ],
  },
  {
    id: 'py-numpy',
    titleHe: 'numpy: מערכים, דגימה ומטריצות',
    titleEn: 'numpy: arrays, sampling and matrices',
    week: 3,
    entries: [
      { fn: 'np.array()', syntax: 'np.array([1, 2, 3])', he: 'מערך numpy: כל הערכים מאותו סוג, ופעולות חשבון חלות על כל איבר.', en: 'A numpy array: one value type; arithmetic applies to every element.', example: 'import numpy as np\nx = np.array([8, 9, 4, 3])\nprint(x * 2)\nprint(x.shape)', unit: '3.5', week: 3, link: U('3.5') },
      { fn: 'np.arange()', syntax: 'np.arange(start, stop, step)', he: 'מערך של מספרים בקפיצות קבועות, עד stop ולא כולל אותו.', en: 'Evenly spaced values up to, not including, stop.', example: 'import numpy as np\nsubject = np.arange(1, 101)\nprint(subject[:5])\nprint(np.arange(0, 20, 5))', unit: '3.6', week: 3, link: U('3.6') },
      { fn: 'np.linspace() / np.zeros() / np.ones()', syntax: 'np.linspace(start, stop, num)', he: 'linspace: מספר קבוע של ערכים במרווחים שווים, כולל stop. zeros / ones: מערך של אפסים או אחדות.', en: 'linspace: a fixed number of evenly spaced values, stop included. zeros / ones: arrays of 0 or 1.', example: 'import numpy as np\nprint(np.linspace(0, 1, 5))\nprint(np.zeros(3))\nprint(np.ones(3))', unit: '3.6', week: 3, link: U('3.6') },
      { fn: 'np.random.normal()', syntax: 'np.random.normal(loc, scale, size)', he: 'דגימה מהתפלגות נורמלית: loc הוא הממוצע, scale סטיית התקן, size מספר הערכים.', en: 'Samples from a normal distribution: loc = mean, scale = SD, size = number of values.', example: 'import numpy as np\nnp.random.seed(1)\niq = np.random.normal(100, 15, 100)\nprint(iq.mean())', unit: '3.6', week: 3, link: U('3.6') },
      { fn: 'np.random.uniform()', syntax: 'np.random.uniform(low, high, size)', he: 'דגימה מהתפלגות אחידה רציפה בין low ל-high.', en: 'Samples from a continuous uniform distribution between low and high.', example: 'import numpy as np\nanxiety = np.random.uniform(0, 100, 10)\nprint(anxiety)', unit: '3.6', week: 3, link: U('3.6') },
      { fn: 'np.random.binomial()', syntax: 'np.random.binomial(n, p, size)', he: 'דגימה בינומית. עם n=1 כל ערך הוא 0 או 1 (ברנולי), בהסתברות p ל-1.', en: 'Binomial sampling. With n=1 each value is 0 or 1 (Bernoulli) with probability p of 1.', example: 'import numpy as np\ndepression = np.random.binomial(1, 0.15, 100)\nprint(depression.mean())', unit: '3.6', week: 3, link: U('3.6') },
      { fn: 'np.random.choice()', syntax: 'np.random.choice(values, size, replace=True)', he: 'בחירה אקראית מתוך ערכים נתונים, למשל גילאים או קטגוריות.', en: 'Random choice from given values, e.g. ages or categories.', example: 'import numpy as np\nage = np.random.choice(np.arange(15, 41), 100)\ngender = np.random.choice(["female", "male"], 100)\nprint(age[:5], gender[:5])', unit: '3.6', week: 3, link: U('3.6') },
      { fn: '.shape', syntax: 'x.shape', he: 'המימדים של מערך או טבלה: (שורות, עמודות).', en: 'Dimensions of an array or data frame: (rows, columns).', example: 'import numpy as np\nm = np.zeros((3, 2))\nprint(m.shape)', unit: '3.7', week: 4, link: U('3.7') },
      { fn: 'np.nan', syntax: 'x[i] = np.nan', he: 'ערך חסר מספרי. np.nan אינו שווה לשום ערך, גם לא לעצמו; בודקים אותו עם np.isnan או isna().', en: 'A numeric missing value. np.nan equals nothing, not even itself; test with np.isnan or isna().', example: 'import numpy as np\nx = np.array([1.0, 2.0, 3.0])\nx[1] = np.nan\nprint(x)\nprint(np.isnan(x))', unit: '3.8', week: 5, link: U('3.8') },
      { fn: 'np.column_stack()', syntax: 'np.column_stack((x1, x2))', he: 'מחבר וקטורים כעמודות של מטריצה.', en: 'Combines vectors as the columns of a matrix.', example: 'import numpy as np\nx1 = np.array([1, 2, 3])\nx2 = np.array([4, 5, 6])\nm = np.column_stack((x1, x2))\nprint(m)\nprint(m.shape)', unit: '3.9', week: 6, link: U('3.9') },
      { fn: 'm[row, col]', syntax: 'm[3, 1]', he: 'גישה לתא במטריצה לפי [שורה, עמודה], כשהספירה מתחילה ב-0. ‏: לבדו פירושו "הכול".', en: 'Access a matrix cell by [row, column], counting from 0. A bare : means "all".', example: 'import numpy as np\nm = np.array([[1, 2], [3, 4], [5, 6]])\nprint(m[2, 1])\nprint(m[:, 0])\nm[0, 1] = 100\nprint(m)', unit: '3.12', week: 6, link: U('3.12') },
      { fn: 'axis=0 / axis=1', syntax: 'm.mean(axis=0)', he: 'axis=0 מחשב לכל עמודה (לאורך השורות), axis=1 מחשב לכל שורה.', en: 'axis=0 computes per column (down the rows); axis=1 per row.', example: 'import numpy as np\nm = np.array([[1, 2], [3, 4], [5, 6]])\nprint(m.mean(axis=0))\nprint(m.sum(axis=1))', unit: '3.13', week: 6, link: U('3.13') },
      { fn: 'np.where()', syntax: 'np.where(condition, if_true, if_false)', he: 'בודק תנאי על כל הערכים בבת אחת, בלי לולאה.', en: 'Tests a condition on all values at once, without a loop.', example: 'import numpy as np\nrts = np.array([450, 1200, 800, 1500])\nspeed = np.where(rts > 1000, "slow", "ok")\nprint(speed)', unit: '7.2', week: 6, link: U('7.2') },
    ],
  },
  {
    id: 'py-pandas',
    titleHe: 'pandas: טבלאות נתונים',
    titleEn: 'pandas: data frames',
    week: 2,
    entries: [
      { fn: 'pd.DataFrame()', syntax: 'pd.DataFrame({"col": values})', he: 'יוצר טבלת נתונים ממילון: כל מפתח הוא שם עמודה וכל ערך הוא רשימה או מערך.', en: 'Creates a data frame from a dictionary: each key is a column name, each value a list or array.', example: 'import pandas as pd\ndf = pd.DataFrame({\n    "subj": [1, 2, 3],\n    "age": [15, 29, 31]\n})\nprint(df)', unit: '4.2', week: 2, link: U('4.2') },
      { fn: 'df.to_csv()', syntax: 'df.to_csv("data.csv", index=False)', he: 'שומר את הטבלה לקובץ CSV. index=False: לא לשמור את מספרי השורות כעמודה נוספת.', en: 'Saves the data frame as CSV. index=False: do not save the row numbers as an extra column.', example: `${DF}\ndf.to_csv("data.csv", index=False)`, unit: '4.3', week: 2, link: U('4.3') },
      { fn: 'pd.read_csv()', syntax: 'pd.read_csv("data.csv")', he: 'טוען קובץ CSV מתיקיית העבודה לטבלת נתונים. ב-RPad מעלים את הקובץ דרך חלון הקבצים.', en: 'Loads a CSV file from the working directory. In RPad, upload the file through the Files panel.', example: `${DF}\ndf.to_csv("data.csv", index=False)\ndf2 = pd.read_csv("data.csv")\nprint(df2.head())`, unit: '4.4', week: 4, link: W(4), note: 'The file must exist in the working directory first (upload it or create it with to_csv).' },
      { fn: "df['col']", syntax: 'df["age"]  /  df[["age"]]', he: 'בחירת עמודה: סוגריים בודדים מחזירים Series, סוגריים כפולים מחזירים DataFrame.', en: 'Column access: single brackets give a Series, double brackets a DataFrame.', example: `${DF}\nprint(df["age"])\nprint(df[["age", "iq"]])`, unit: '4.4', week: 3, link: U('4.4') },
      { fn: 'df.iloc[] / df.loc[]', syntax: 'df.iloc[4]  /  df.loc[9, "age"]', he: 'iloc ניגש לפי מיקום (מתחיל ב-0); loc ניגש לפי תווית השורה ושם העמודה, וגם משנה ערך בתא.', en: 'iloc selects by position (from 0); loc by row label and column name, and can change a cell.', example: `${DF}\nprint(df.iloc[4])\nprint(df.loc[2, "age"])\ndf.loc[2, "age"] = 31\nprint(df.loc[2, "age"])`, unit: '4.4', week: 3, link: U('4.4') },
      { fn: 'df.columns / df.shape', syntax: 'df.columns; df.shape', he: 'שמות העמודות, ומספר השורות והעמודות.', en: 'Column names, and the number of rows and columns.', example: `${DF}\nprint(df.columns)\nprint(df.shape)`, unit: '4.5', week: 4, link: U('4.5') },
      { fn: 'df.drop() / .pop()', syntax: 'df.drop(columns=[...]); df.drop(index=[...])', he: 'drop מחזיר טבלה חדשה בלי העמודות או השורות שצוינו. pop מוציא עמודה ומחזיר אותה, ומשנה את הטבלה עצמה.', en: 'drop returns a new data frame without the given columns or rows. pop removes a column in place and returns it.', example: `${DF}\ndf = df.drop(columns=["iq"])\ndf = df.drop(index=[0, 1])\ndf = df.reset_index(drop=True)\ngender = df.pop("gender")\nprint(df)`, unit: '4.5', week: 4, link: U('4.5') },
      { fn: 'filtering (&, |)', syntax: 'df[(df["age"] > 25) & (df["gender"] == "female")]', he: 'סינון שורות לפי תנאי. & הוא "וגם", | הוא "או", וכל תנאי בסוגריים.', en: 'Filters rows by a condition. & means and, | means or; each condition in parentheses.', example: `${DF}\nolder_women = df[(df["age"] > 25) & (df["gender"] == "female")]\nprint(older_women)`, unit: '4.6', week: 4, link: U('4.6') },
      { fn: '.isna().sum()', syntax: 'df.isna().sum()', he: 'סופר ערכים חסרים בכל עמודה.', en: 'Counts missing values in each column.', example: `${DF}\nimport numpy as np\ndf.loc[[1, 3], "age"] = np.nan\nprint(df.isna().sum())`, unit: '4.7', week: 5, link: U('4.7') },
      { fn: '.dropna() / .fillna()', syntax: 'df.dropna(subset=["age"]); df["age"].fillna(value)', he: 'dropna מוחק שורות עם ערך חסר; fillna ממלא ערך חסר בערך שנבחר. mean() וחישובים דומים מתעלמים מ-NaN כברירת מחדל.', en: 'dropna removes rows with missing values; fillna replaces them. mean() and similar skip NaN by default.', example: `${DF}\nimport numpy as np\ndf.loc[1, "age"] = np.nan\nprint(df.dropna(subset=["age"]).shape)\nprint(df["age"].fillna(df["age"].mean()))`, unit: '4.7', week: 5, link: U('4.7') },
      { fn: '.describe() / .mean() / .std() / .median() / .min() / .max()', syntax: 'df["age"].mean(); df.describe()', he: 'סטטיסטיקה תיאורית לעמודה, או טבלת סיכום לכל העמודות המספריות.', en: 'Descriptive statistics for a column, or a summary table of all numeric columns.', example: `${DF}\nprint(df["age"].mean())\nprint(df["age"].std())\nprint(df["age"].median())\nprint(df.describe())`, unit: '4.9', week: 3, link: U('4.9') },
      { fn: '.corr()', syntax: 'df["age"].corr(df["iq"])', he: 'מתאם פירסון בין שתי עמודות (ערכים חסרים מושמטים בזוגות).', en: 'Pearson correlation between two columns (missing values dropped pairwise).', example: `${DF}\nprint(df["age"].corr(df["iq"]))\nprint(df[["age", "iq"]].corr())`, unit: '4.10', week: 5, link: U('4.10') },
      { fn: '.value_counts() / .unique()', syntax: 'df["gender"].value_counts()', he: 'שכיחות כל ערך בעמודה, ורשימת הערכים השונים.', en: 'Frequency of each value in a column, and the distinct values.', example: `${DF}\nprint(df["gender"].value_counts())\nprint(df["gender"].unique())`, unit: '4.11', week: 4, link: U('4.11') },
      { fn: '.groupby() / .agg()', syntax: 'df.groupby("gender")["age"].mean()', he: 'חישוב נפרד לכל קבוצה. עם משתנה קטגוריאלי מוסיפים observed=True.', en: 'Computes separately for each group. With categorical columns add observed=True.', example: `${DF}\nprint(df.groupby("gender")["age"].mean())\nprint(df.groupby("gender")["age"].agg(["mean", "std"]))\nprint(df.groupby("gender")["age"].describe())`, unit: '4.11', week: 4, link: U('4.11') },
      { fn: 'pd.crosstab()', syntax: 'pd.crosstab(df["a"], df["b"])', he: 'טבלת שכיחויות משולבת לשני משתנים קטגוריאליים.', en: 'Cross-tabulation of two categorical variables.', example: `${DF}\ndf["older"] = df["age"] > 25\nprint(pd.crosstab(df["gender"], df["older"]))`, unit: '4.11', week: 4, link: U('4.11') },
    ],
  },
  {
    id: 'py-categorical',
    titleHe: 'משתנים קטגוריאליים',
    titleEn: 'Categorical variables',
    week: 4,
    entries: [
      { fn: ".astype('category')", syntax: 'df["gender"] = df["gender"].astype("category")', he: 'הופך עמודה למשתנה קטגוריאלי.', en: 'Turns a column into a categorical variable.', example: `${DF}\ndf["gender"] = df["gender"].astype("category")\nprint(df["gender"].dtype)`, unit: '2.6', week: 4, link: U('2.6') },
      { fn: 'pd.Categorical()', syntax: 'pd.Categorical(values, categories=[...])', he: 'יוצר משתנה קטגוריאלי וקובע את סדר הקטגוריות. הקטגוריה הראשונה משמשת קבוצת השוואה ברגרסיה.', en: 'Creates a categorical variable and sets the category order; the first category is the reference group in regression.', example: 'import pandas as pd\ngroup = pd.Categorical(["treatment", "control", "control"], categories=["control", "treatment"])\nprint(group.categories)\nprint(group.codes)', unit: '2.6', week: 4, link: U('2.6') },
      { fn: '.cat.categories / .cat.codes', syntax: 'df["gender"].cat.categories', he: 'הקטגוריות לפי הסדר, והקידוד המספרי של כל ערך (מתחיל ב-0).', en: 'The categories in order, and the numeric code of each value (from 0).', example: `${DF}\ndf["gender"] = df["gender"].astype("category")\nprint(df["gender"].cat.categories)\nprint(df["gender"].cat.codes)`, unit: '2.6', week: 4, link: U('2.6') },
    ],
  },
  {
    id: 'py-control',
    titleHe: 'לולאות, תנאים ופונקציות',
    titleEn: 'Loops, conditions and functions',
    week: 6,
    entries: [
      { fn: 'for x in v:', syntax: 'for i in range(1, 11):\n    print(i)', he: 'לולאה שחוזרת על הקוד המוזח לכל ערך. ההזחה (4 רווחים) היא חלק מהתחביר.', en: 'Repeats the indented block for each value. Indentation (4 spaces) is part of the syntax.', example: 'numbers = [-20, 500, 32, 400]\ntotal = 0\nfor number in numbers:\n    total = total + number\nprint(total)\n\nsquares = []\nfor i in range(len(numbers)):\n    squares.append(numbers[i] ** 2)\nprint(squares)', unit: '7.1', week: 6, link: U('7.1') },
      { fn: 'if : / else:', syntax: 'if condition:\n    ...\nelse:\n    ...', he: 'מריץ קוד רק אם התנאי מתקיים; else מטפל במקרה האחר. elif מוסיף תנאי נוסף.', en: 'Runs code only when the condition holds; else handles the other case; elif adds another condition.', example: 'rt = 1200\nif rt > 1000:\n    print("slow")\nelse:\n    print("ok")', unit: '7.2', week: 6, link: U('7.2') },
      { fn: 'def f(): return', syntax: 'def name(a, b):\n    return value', he: 'הגדרת פונקציה: שם, פרמטרים, גוף מוזח, ו-return שמחזיר את התוצאה.', en: 'Defines a function: name, parameters, an indented body and return for the result.', example: 'def add_numbers(a, b):\n    result = a + b\n    return result\n\nprint(add_numbers(3, 4))\n\ndef sum_positive(x):\n    total = 0\n    for value in x:\n        if value > 0:\n            total = total + value\n    return total\n\nprint(sum_positive([3, -2, 7, -8, 1]))', unit: '8.1', week: 6, link: U('8.1') },
      { fn: 'NameError / debugging', syntax: "NameError: name 'x3' is not defined", he: 'קוראים את השורה האחרונה של הודעת השגיאה ואת מספר השורה בקוד. הדפסה (print) בתוך פונקציה עוזרת לראות ערכי ביניים.', en: 'Read the last line of the error and the line number. A print() inside a function shows intermediate values.', example: 'def mean_of(values):\n    total = sum(values)\n    print("total:", total)\n    return total / len(values)\n\nprint(mean_of([2, 4, 6]))', unit: '8.2', week: 6, link: U('8.2') },
    ],
  },
  {
    id: 'py-plots',
    titleHe: 'גרפים: pandas ו-matplotlib',
    titleEn: 'Plots: pandas and matplotlib',
    week: 3,
    entries: [
      { fn: '.plot.hist() / .plot.scatter() / .boxplot()', syntax: 'ax = df["age"].plot.hist(title="...")', he: 'גרפים מהירים ישירות מתוך הטבלה. הפונקציה מחזירה ax, שבו קובעים כותרות צירים.', en: 'Quick plots straight from the data frame. The returned ax sets axis labels.', example: `${DF}\nax = df["age"].plot.hist(title="Histogram of age")\nax.set_xlabel("age")`, unit: '5.1', week: 3, link: U('5.1') },
      { fn: 'df.boxplot()', syntax: 'df.boxplot(column="anxiety", by="gender")', he: 'boxplot לפי קבוצות. plt.suptitle("") מסיר את הכותרת האוטומטית.', en: 'Boxplot by group. plt.suptitle("") removes the automatic title.', example: `${DF}\nimport matplotlib.pyplot as plt\ndf.boxplot(column="iq", by="gender")\nplt.suptitle("")\nplt.title("IQ by gender")\nplt.show()`, unit: '5.1', week: 4, link: W(4) },
      { fn: 'plt.scatter()', syntax: 'plt.scatter(x, y)', he: 'גרף פיזור. plt.figure(figsize=(w, h)) קובע את גודל הגרף.', en: 'Scatter plot. plt.figure(figsize=(w, h)) sets the size.', example: `${DF}\nimport matplotlib.pyplot as plt\nplt.figure(figsize=(6, 4))\nplt.scatter(df["age"], df["iq"])\nplt.show()`, unit: '5.3', week: 5, link: U('5.3') },
      { fn: 'plt.plot() / xlabel / ylabel / title / xlim / ylim', syntax: 'plt.plot(x, y, color="red")', he: 'קו (למשל קו רגרסיה מהחותך והשיפוע), עם כותרת, שמות צירים וטווחי צירים. plt.show() מציג את הגרף.', en: 'A line (e.g. a regression line from intercept and slope) with title, axis labels and limits. plt.show() displays the plot.', example: 'import numpy as np\nimport matplotlib.pyplot as plt\nx_line = np.array([15, 40])\nplt.plot(x_line, 90 + 0.5 * x_line, color="red")\nplt.title("IQ by age")\nplt.xlabel("age")\nplt.ylabel("iq")\nplt.xlim(15, 40)\nplt.ylim(90, 115)\nplt.show()', unit: '5.4', week: 5, link: U('5.4') },
      { fn: 'plt.text()', syntax: 'plt.text(x, y, "text", ha="center")', he: 'כותב טקסט על הגרף במיקום (x, y). ha="center" ממרכז אותו.', en: 'Writes text on the plot at (x, y). ha="center" centres it.', example: 'import matplotlib.pyplot as plt\nplt.bar(["control", "treatment"], [50, 61])\nplt.ylim(0, 75)\nplt.text(1, 66, "Highest mean", ha="center")\nplt.show()', unit: '5.8', week: 7, link: U('5.8') },
      { fn: 'plt.subplots() / fig.suptitle() / fig.tight_layout()', syntax: 'fig, axes = plt.subplots(1, 2, figsize=(10, 4))', he: 'כמה גרפים בתרשים אחד. axes[0] הוא הפאנל הראשון; בפאנל משתמשים ב-set_title, set_xlabel, set_ylabel, set_ylim ו-text.', en: 'Several plots in one figure. axes[0] is the first panel; panels use set_title, set_xlabel, set_ylabel, set_ylim and text.', example: 'import matplotlib.pyplot as plt\nfig, axes = plt.subplots(1, 2, figsize=(10, 4))\naxes[0].bar(["a", "b"], [3, 5])\naxes[0].set_title("Panel 1")\naxes[1].scatter([1, 2, 3], [3, 1, 2])\naxes[1].set_title("Panel 2")\naxes[1].set_ylim(0, 4)\nfig.suptitle("My first figure")\nfig.tight_layout()\nplt.show()', unit: '5.9', week: 7, link: U('5.9') },
      { fn: 'fig.savefig()', syntax: 'fig.savefig("my_figure.png", dpi=300)', he: 'שומר את התרשים לקובץ (PNG או PDF). שומרים לפני plt.show(). ב-RPad הקובץ מופיע בחלון הקבצים.', en: 'Saves the figure to a file (PNG or PDF). Save before plt.show(). In RPad the file appears in the Files panel.', example: 'import matplotlib.pyplot as plt\nfig, ax = plt.subplots()\nax.plot([1, 2, 3], [2, 4, 3])\nfig.savefig("my_figure.png", dpi=300)\nfig.savefig("my_figure.pdf")\nplt.show()', unit: '5.9', week: 7, link: U('5.9') },
    ],
  },
  {
    id: 'py-seaborn',
    titleHe: 'seaborn',
    titleEn: 'seaborn',
    week: 5,
    entries: [
      { fn: 'sns.regplot()', syntax: 'sns.regplot(data=df, x="age", y="iq")', he: 'גרף פיזור עם קו רגרסיה ורווח סמך של 95%. ci=None מסיר את הרצועה; scatter=False מציג רק את הקו.', en: 'Scatter plot with a regression line and 95% confidence band. ci=None removes the band; scatter=False shows only the line.', example: `${DF}\nimport matplotlib.pyplot as plt\nimport seaborn as sns\nsns.regplot(data=df, x="age", y="iq")\nplt.title("IQ by age")\nplt.show()`, unit: '5.5', week: 5, link: U('5.5') },
      { fn: 'sns.barplot()', syntax: 'sns.barplot(data=df, x="group", y="score", errorbar="se")', he: 'עמודה בגובה הממוצע לכל קטגוריה. errorbar="se" מוסיף טעות תקן.', en: 'A bar at the mean of each category. errorbar="se" adds the standard error.', example: `${DF}\nimport matplotlib.pyplot as plt\nimport seaborn as sns\nsns.barplot(data=df, x="gender", y="iq", errorbar="se")\nplt.title("IQ by gender")\nplt.show()`, unit: '5.6', week: 7, link: U('5.6') },
      { fn: 'sns.boxplot()', syntax: 'sns.boxplot(data=df, x="group", y="score", hue="gender")', he: 'boxplot לפי קבוצה, וצבע לפי משתנה נוסף (hue).', en: 'Boxplot by group, coloured by another variable (hue).', example: `${DF}\nimport matplotlib.pyplot as plt\nimport seaborn as sns\ndf["older"] = df["age"] > 25\nsns.boxplot(data=df, x="older", y="iq", hue="gender")\nplt.show()`, unit: '5.7', week: 7, link: U('5.7') },
    ],
  },
  {
    id: 'py-models',
    titleHe: 'רגרסיה: scikit-learn ו-statsmodels',
    titleEn: 'Regression: scikit-learn and statsmodels',
    week: 5,
    entries: [
      { fn: 'LinearRegression()', syntax: 'model = LinearRegression().fit(df[["x"]], df["y"])', he: 'רגרסיה ליניארית: fit מתאים את המודל (המנבא בסוגריים כפולים). intercept_ הוא החותך, coef_ השיפועים, predict מנבא ערכים.', en: 'Linear regression: fit estimates the model (predictor in double brackets). intercept_ is the intercept, coef_ the slopes, predict gives predictions.', example: `${DF}\nfrom sklearn.linear_model import LinearRegression\nmodel = LinearRegression()\nmodel.fit(df[["age"]], df["iq"])\nprint("intercept:", model.intercept_)\nprint("slope:", model.coef_[0])\nprint(model.predict(df[["age"]])[:3])`, unit: '6.2', week: 5, link: U('6.2') },
      { fn: 'smf.ols().fit()', syntax: 'smf.ols("y ~ x", data=df).fit()', he: 'רגרסיה עם נוסחה בסגנון R. ב-summary קוראים את coef (חותך ושיפוע), את P>|t| ואת R-squared.', en: 'Regression with an R-style formula. In summary() read coef (intercept, slope), P>|t| and R-squared.', example: `${DF}\nimport statsmodels.formula.api as smf\nmodel = smf.ols("iq ~ age", data=df).fit()\nprint(model.summary())\nprint(model.params)`, unit: '6.3', week: 8, link: U('6.3') },
      { fn: 'categorical predictor', syntax: 'smf.ols("y ~ group", data=df).fit()', he: 'מנבא דיכוטומי: הקטגוריה הראשונה היא קבוצת ההשוואה (0). המקדם group[T.treatment] הוא ההפרש בין ממוצעי הקבוצות.', en: 'Dichotomous predictor: the first category is the reference (0). group[T.treatment] is the difference between the group means.', example: 'import pandas as pd\nimport statsmodels.formula.api as smf\ndf = pd.DataFrame({\n    "group": ["control", "treatment"] * 4,\n    "mood": [10, 14, 11, 15, 9, 16, 12, 13]\n})\ndf["group"] = pd.Categorical(df["group"], categories=["control", "treatment"])\nmodel_group = smf.ols("mood ~ group", data=df).fit()\nprint(model_group.params)\nprint(df.groupby("group", observed=True)["mood"].mean())', unit: '6.4', week: 8, link: U('6.4') },
    ],
  },
  {
    id: 'py-colab',
    titleHe: 'פקודות Colab וחבילות',
    titleEn: 'Colab commands and packages',
    week: 2,
    entries: [
      { fn: '%pip install', syntax: '%pip install seaborn', he: 'מתקין חבילה. ב-RPad הספריות של הקורס נטענות אוטומטית ב-import, ו-%pip install מתקין חבילות של Pyodide או חבילות PyPI שכתובות בפייתון בלבד. אחרי התקנה עדיין צריך import.', en: 'Installs a package. In RPad the course libraries load automatically on import; %pip install adds Pyodide packages or pure-Python PyPI packages. import is still needed afterwards.', example: '%pip install seaborn\nimport seaborn as sns\nprint(sns.__version__)', unit: 'code 4.8', week: 4, link: C('4.8') },
      { fn: 'import … as …', syntax: 'import pandas as pd', he: 'טוען חבילה לסשן. הקיצורים המקובלים בקורס: np, pd, plt, sns, smf. אחרי טעינה מחדש של הדף צריך להריץ שוב את שורות ה-import.', en: 'Loads a package into the session. Course aliases: np, pd, plt, sns, smf. After a page reload the import lines must run again.', example: 'import numpy as np\nimport pandas as pd\nimport matplotlib.pyplot as plt\nprint(np.__version__, pd.__version__)', unit: '1.2', week: 4, link: U('1.2') },
      { fn: '!pwd / !ls', syntax: '!pwd', he: 'ב-Colab אלה פקודות טרמינל שרצות במחשב של Google. בדפדפן אין טרמינל, ולכן ב-RPad משתמשים בפייתון: os.getcwd() ו-os.listdir().', en: 'In Colab these are terminal commands on Google\'s machine. A browser has no terminal, so RPad uses Python instead: os.getcwd() and os.listdir().', example: 'import os\nprint(os.getcwd())\nprint(os.listdir())', unit: 'code 4.1', week: 2, link: C('4.1'), note: '!pwd and !ls are not available in RPad; the example shows the Python equivalent.' },
    ],
  },
];

export function searchPyReference(query: string): RefEntry[] {
  const q = query.trim().toLowerCase();
  const all = PY_REFERENCE.flatMap((t) => t.entries);
  if (!q) return all;
  return all.filter((e) => e.fn.toLowerCase().includes(q) || e.he.includes(q) || e.en.toLowerCase().includes(q) || e.syntax.toLowerCase().includes(q));
}
