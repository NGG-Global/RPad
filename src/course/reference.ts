/**
 * R command reference for the course "Foundations of programming for
 * empirical science" (TAU, School of Psychological Sciences).
 *
 * Sources, checked against the published site:
 * - the course command list (commands.html, R section),
 * - the R book (book.html, units r1-1 … r9-2; the week of each unit is the
 *   site's own data-w value),
 * - the code-management book for Colab and packages (code4-2, code4-8, code5-2),
 * - the weekly assignments and the published R solutions (weeks 2-6), for
 *   commands that appear only there (linked to the week page).
 *
 * Every example is self-contained and is executed against the real R engine
 * in tests/integration/reference.test.ts.
 */
export const COURSE_BASE = 'https://nitzanshahar.github.io/general-code-course-psy-tau/';

export interface RefEntry {
  fn: string;
  syntax: string;
  he: string;
  en: string;
  example: string;
  /** Course unit id as shown on the site, e.g. "4.5" or "code 4.8". */
  unit: string;
  /** Course week in which the unit is taught; absent when the source is the command list only. */
  week?: number;
  /** Relative link on the course site. */
  link: string;
  note?: string;
}

export interface RefTopic {
  id: string;
  titleHe: string;
  titleEn: string;
  week: number;
  entries: RefEntry[];
}

const U = (unit: string) => `book.html#r${unit.replace('.', '-')}`;
const C = (unit: string) => `book.html#code${unit.replace('.', '-')}`;
const W = (n: number) => `week-${n}.html`;
const COMMANDS = 'commands.html';

/** A small data frame in the shape of the weekly assignments. */
const DF = `df = data.frame(
  subject = c(1, 2, 3, 4, 5, 6),
  gender  = c("male", "male", "female", "female", "female", "male"),
  age     = c(15, 29, 31, 28, 20, 35),
  iq      = c(100, 115, 98, 120, 105, 110)
)`;

/** The simulated data of the book's week 7 units (r6-5 … r6-8). */
const DF7 = `set.seed(1)
df = data.frame(
  group  = rep(c("control", "treatment"), each = 40),
  gender = rep(c("female", "male"), times = 40),
  score  = c(rnorm(40, mean = 50, sd = 10), rnorm(40, mean = 60, sd = 10))
)`;

/** The simulated data of the book's week 8 units (r7-2 … r7-4). */
const DF8 = `set.seed(1)
df = data.frame(
  sleep  = rnorm(100, mean = 7, sd = 1),
  stress = rnorm(100, mean = 50, sd = 10),
  group  = rep(c("control", "treatment"), each = 50)
)
df$mood = 20 + 4 * df$sleep - 0.3 * df$stress +
  ifelse(df$group == "treatment", 5, 0) + rnorm(100, mean = 0, sd = 5)`;

const SUMMARY7 = `df_summary = df |>
  group_by(group) |>
  summarise(mean_score = mean(score),
            se_score   = sd(score) / sqrt(n()))`;

const P1 = `p1 = ggplot(df_summary, aes(x = group, y = mean_score)) +
  geom_col() +
  geom_errorbar(aes(ymin = mean_score - se_score, ymax = mean_score + se_score),
                width = 0.2) +
  labs(title = "Score by group", x = "Group", y = "Mean score (SE)")`;

export const COURSE_REFERENCE: RefTopic[] = [
  {
    id: 'basics',
    titleHe: 'יסודות: אובייקטים, הערות וחבילות',
    titleEn: 'Basics: objects, comments and packages',
    week: 2,
    entries: [
      { fn: 'header (assignment)', syntax: '# Foundations of programming for empirical science\n# Week 2\n# assignment by First Last, id 123456789', he: 'בראש כל מטלה כותבים את שם הקורס, השבוע, השם ומספר תעודת הזהות, כמו בפתרונות שפורסמו באתר.', en: 'Every assignment starts with the course name, the week, your name and your ID, as in the published solutions.', example: '# Foundations of programming for empirical science\n# Week 2\n# assignment by Dana Levi, id 123456789\n\nprint("hello from R")', unit: 'week 2', week: 2, link: W(2), note: 'The code-management book (unit 5.2) still shows the older header "# R course for beginners"; the weekly assignments ask for course name, week, ID and name, as above.' },
      { fn: '# comments / #### TITLE ####', syntax: '#### TITLE ####\n# 1. subtitle', he: 'הערה מתחילה ב-# ו-R לא מריץ אותה. כותרת לפסקת קוד נכתבת באותיות גדולות בין #### ל-####, וכותרת משנה ממוספרת ופותחת במילת פעולה. רווחים סביב אופרטורים ושורה ריקה בין פסקאות שומרים על קוד קריא.', en: 'A comment starts with # and is not run. Section titles are capitals between #### and ####; sub-headings are numbered and start with a verb. Spaces around operators and blank lines between blocks keep code readable.', example: '#### CREATE VAR ####\n\n# 1. Assign values\na = (100 + 3) - 2\nb = 10\nc = a + b\n\n# 2. Examine\nprint(c)', unit: '1.3', week: 2, link: U('1.3') },
      { fn: '= / <- (assignment)', syntax: 'x = 1', he: 'השמה: שומרת ערך במשתנה. בקורס משתמשים ב-=, ו-<- עושה אותו דבר. פעולות חשבון: + - * / ו-^ (חזקה).', en: 'Assignment stores a value in a variable. The course uses =; <- does the same. Arithmetic: + - * / and ^ (power).', example: 'x = 1\nx = x + 5\nx = x - 2\nx = 2 * x\nx = x / 3\nprint(x)\ny <- 2^3\nprint(y)', unit: '2.2', week: 2, link: U('2.2') },
      { fn: 'print() / class()', syntax: 'print(x); class(x)', he: 'print מדפיס ערך. class מחזיר את סוג האובייקט: numeric, character, logical, factor ועוד.', en: 'print shows a value. class returns the type of an object: numeric, character, logical, factor and more.', example: 'x = 5\nprint(x)\nclass(x)\nclass("hello world")\nclass(TRUE)', unit: '2.2', week: 2, link: U('2.2') },
      { fn: '"string"', syntax: 'x = "text"', he: 'מחרוזת (character) נכתבת בין גרשיים.', en: 'A string (character) is written between quotes.', example: 'x = "hello world"\nprint(x)\nclass(x)', unit: '2.3', week: 2, link: U('2.3') },
      { fn: 'TRUE / FALSE', syntax: 'x > 5; x == 2; x != 2; !', he: 'ערך לוגי. השוואות: > < == !=. חיבור תנאים: & (וגם), | (או), ! (שלילה). ערכים לוגיים משמשים לאינדקס, וכפל ב-1 הופך אותם ל-0 ו-1.', en: 'Logical values. Comparisons: > < == !=. Combine with & (and), | (or), ! (not). Logical values select elements, and multiplying by 1 gives 0/1.', example: 'x = 1:10\nx > 5\nx == 2\nx[x > 8]\n(x > 5) * 1\n(x > 2) & (x < 5)\n!(x > 5)', unit: '2.5', week: 4, link: U('2.5') },
      { fn: 'factor() / levels() / as.numeric()', syntax: 'factor(x, levels = c(...), labels = c(...))', he: 'משתנה קטגוריאלי. הקידוד המספרי מתחיל ב-1. levels מראה את הרמות, ו-as.numeric את הקידוד. as.factor (בפתרון של שבוע 4) הופך משתנה קיים לקטגוריאלי.', en: 'A categorical variable; the numeric codes start at 1. levels shows the categories, as.numeric the codes. as.factor (used in the week 4 solution) converts an existing variable.', example: 'gender = c("male", "male", "female", "female", "female", "male")\ngender = factor(gender)\nlevels(gender)\nas.numeric(gender)\n\ndepression = c(0, 1, 0, 0, 1, 1, 0, 1, 0, 0)\ndepression = factor(depression, levels = c(0, 1), labels = c("no", "yes"))\nprint(depression)\n\nsex = as.factor(c("female", "male"))\nlevels(sex)', unit: '2.4', week: 4, link: U('2.4') },
      { fn: 'R.version.string / getwd()', syntax: 'R.version.string; getwd()', he: 'גרסת R ותיקיית העבודה. ב-Colab התיקייה היא /content; ב-RPad לכל פרויקט תיקייה משלו, והקבצים שבה מופיעים בחלון הקבצים.', en: 'The R version and the working directory. In Colab the folder is /content; in RPad each project has its own folder, shown in the Files panel.', example: 'print("hello from R")\nR.version.string\ngetwd()', unit: 'code 4.2', week: 2, link: C('4.2') },
      { fn: 'install.packages() / library() / packageVersion()', syntax: 'install.packages("psych"); library(psych)', he: 'התקנה מורידה חבילה פעם אחת; טעינה עם library() נדרשת בכל הרצה מחדש. ב-RPad החבילה יורדת אוטומטית כש-library() מופיע בקוד, אבל עדיין צריך את שורת ה-library().', en: 'Installing downloads a package once; library() loads it in every new session. In RPad the package is downloaded automatically when library() appears in the code, but the library() line is still needed.', example: 'library(psych)\npackageVersion("psych")\ndescribe(data.frame(age = c(15, 29, 31, 28), iq = c(100, 115, 98, 120)))', unit: 'code 4.8', week: 4, link: C('4.8'), note: 'RPad installs WebAssembly builds from repo.r-wasm.org; packages without such a build cannot be installed.' },
    ],
  },
  {
    id: 'vectors',
    titleHe: 'וקטורים ודגימה',
    titleEn: 'Vectors and sampling',
    week: 2,
    entries: [
      { fn: 'c()', syntax: 'x = c(8, 9, 4, 3)', he: 'יוצר וקטור. כל הערכים מאותו סוג, ופעולת חשבון חלה על כל איבר.', en: 'Creates a vector. All values share one type; arithmetic applies to every element.', example: 'x = c(8, 9, 4, 3)\nx * 2\nx^2\nprint(x)', unit: '3.2', week: 2, link: U('3.2') },
      { fn: 'c("a", "b")', syntax: 'y = c("a", "b", "c")', he: 'וקטור מחרוזות.', en: 'A character vector.', example: 'y = c("a", "b", "c")\nprint(y)\nclass(y)', unit: '3.4', week: 2, link: U('3.4') },
      { fn: 'seq() / :', syntax: 'seq(from, to, by)', he: 'רצף מספרים בקפיצות קבועות. 1:100 הוא קיצור לרצף בקפיצות של 1.', en: 'A sequence with a fixed step. 1:100 is shorthand for a step of 1.', example: 'seq(1, 10, by = 1)\nseq(1, 20, by = 5)\nx = 1:100\nprint(x)', unit: '3.3', week: 3, link: U('3.3') },
      { fn: 'rep()', syntax: 'rep(x, each = n); rep(x, times = n)', he: 'חוזר על ערכים: each חוזר על כל ערך ברצף, times חוזר על הווקטור כולו.', en: 'Repeats values: each repeats every value in a row, times repeats the whole vector.', example: 'rep(c("control", "treatment"), each = 3)\nrep(c("female", "male"), times = 3)', unit: '6.5', week: 7, link: U('6.5') },
      { fn: 'length() / unique()', syntax: 'length(x); unique(x)', he: 'מספר האיברים בווקטור, והערכים השונים שבו.', en: 'Number of elements, and the distinct values.', example: 'gender = c("male", "male", "female", "female", "female", "male")\nlength(gender)\nunique(gender)', unit: '4.5', week: 3, link: U('4.5') },
      { fn: 'sample()', syntax: 'sample(x, size, replace = TRUE, prob = NULL)', he: 'דגימה אקראית מתוך וקטור. replace = TRUE מאפשר חזרות, prob קובע הסתברות לכל ערך. כך דוגמים גיל שלם (התפלגות אחידה בדידה) ומגדר.', en: 'Random sampling from a vector. replace = TRUE allows repeats; prob sets a probability per value. This is how the course samples whole ages (discrete uniform) and gender.', example: 'x = c(10, 100)\ny = sample(x, size = 10, replace = TRUE, prob = c(0.2, 0.8))\nprint(y)\nage = sample(seq(15, 40), 100, replace = TRUE)\ngender = sample(c("female", "male"), 100, replace = TRUE)\nhead(age)\nhead(gender)', unit: '3.5', week: 3, link: U('3.5'), note: 'With replace = FALSE the sample cannot be larger than the vector: sample(c(10, 100), 10, replace = FALSE) stops with an error (the book asks you to try this).' },
      { fn: 'rbinom()', syntax: 'rbinom(n, size, prob)', he: 'דגימה בינומית. עם size = 1 כל ערך הוא 0 או 1 (ברנולי), בהסתברות prob ל-1.', en: 'Binomial sampling. With size = 1 each value is 0 or 1 (Bernoulli), with probability prob of 1.', example: 'y = rbinom(10, 1, 0.5)\nprint(y)\ndepression = rbinom(100, size = 1, prob = 0.15)\nmean(depression)', unit: '5.1', week: 3, link: U('5.1') },
      { fn: 'runif()', syntax: 'runif(n, min, max)', he: 'דגימה מהתפלגות אחידה רציפה בין min ל-max.', en: 'Samples from a continuous uniform distribution between min and max.', example: 'y = runif(10, 1, 100)\nprint(y)\nanxiety = runif(100, min = 0, max = 100)\nsummary(anxiety)', unit: '5.2', week: 3, link: U('5.2') },
      { fn: 'rnorm()', syntax: 'rnorm(n, mean, sd)', he: 'דגימה מהתפלגות נורמלית עם ממוצע וסטיית תקן.', en: 'Samples from a normal distribution with a mean and SD.', example: 'x = rnorm(100, mean = 0, sd = 1)\nhead(x)\niq = rnorm(100, mean = 100, sd = 15)\nmean(iq)', unit: '5.3', week: 3, link: U('5.3') },
      { fn: 'set.seed()', syntax: 'set.seed(1)', he: 'קובע נקודת התחלה לדגימה האקראית, כך שהרצה חוזרת נותנת את אותם ערכים.', en: 'Fixes the starting point of random sampling, so a re-run gives the same values.', example: 'set.seed(1)\nrnorm(3)\nset.seed(1)\nrnorm(3)', unit: '6.5', week: 7, link: U('6.5') },
    ],
  },
  {
    id: 'dataframe',
    titleHe: 'טבלת נתונים (data frame)',
    titleEn: 'Data frames',
    week: 2,
    entries: [
      { fn: 'data.frame()', syntax: 'data.frame(x, y)', he: 'מאגד וקטורים באותו אורך לטבלה: כל שורה תצפית וכל עמודה משתנה.', en: 'Combines equal-length vectors into a table: rows are observations, columns are variables.', example: 'x = c(1, 2, 3, 4, 5)\ny = c("a", "b", "a", "b", "c")\ndf = data.frame(x, y)\nprint(df)', unit: '4.1', week: 2, link: U('4.1') },
      { fn: 'write.csv() / read.csv()', syntax: 'write.csv(df, "df.csv", row.names = FALSE); df = read.csv("df.csv")', he: 'שמירה וטעינה של קובץ CSV. row.names = FALSE: בלי עמודה נוספת של מספרי שורות. ב-RPad מעלים קובץ דרך חלון הקבצים, וקוראים אותו בשם בלבד.', en: 'Save and load a CSV file. row.names = FALSE: no extra column of row numbers. In RPad, upload a file in the Files panel and read it by name.', example: `${DF}\nwrite.csv(df, "df.csv", row.names = FALSE)\ndf2 = read.csv("df.csv")\nhead(df2)`, unit: '4.2', week: 2, link: U('4.2') },
      { fn: 'save() / load()', syntax: 'save(df, file = "df.rdata"); load("df.rdata")', he: 'שמירה וטעינה בפורמט של R. load מחזיר את האובייקט לסביבה בשמו המקורי.', en: 'Save and load in R format. load restores the object under its original name.', example: `${DF}\nsave(df, file = "df.rdata")\nload("df.rdata")\nprint(df)`, unit: '4.2', week: 2, link: U('4.2') },
      { fn: 'names() / $', syntax: 'names(df); df$age', he: 'שמות המשתנים, וגישה למשתנה בודד עם $.', en: 'Variable names, and access to one variable with $.', example: `${DF}\nnames(df)\nprint(df$age)\nmean(df$age)`, unit: '4.3', week: 3, link: U('4.3') },
      { fn: 'head() / tail() / dim() / nrow() / ncol()', syntax: 'head(df, 10); dim(df)', he: 'השורות הראשונות והאחרונות, ומימדי הטבלה.', en: 'First and last rows, and the table dimensions.', example: `${DF}\nhead(df, 3)\ntail(df, 3)\ndim(df)\nnrow(df)\nncol(df)`, unit: '4.5', week: 3, link: U('4.5') },
      { fn: 'df[row, col]', syntax: 'df[1, 1]; df[2:4, "age"]; df[5, ]', he: 'אינדקס: שורה ועמודה לפי מספר או שם. מקום ריק לפני או אחרי הפסיק פירושו כל השורות או כל העמודות. הספירה מתחילה ב-1.', en: 'Indexing by row and column number or name. An empty slot before or after the comma means all rows or all columns. Counting starts at 1.', example: `${DF}\nprint(df[1, 1])\nprint(df[2:4, 3])\nprint(df[2:4, "age"])\nprint(df[2:4, ])\nmean(df[1:3, "age"])`, unit: '4.4', week: 4, link: U('4.4') },
      { fn: 'change / delete', syntax: 'df$age[10] = 20; df$col = NULL; df[-c(60, 72), ]', he: 'שינוי תא בהשמה, מחיקת עמודה עם NULL ומחיקת שורות עם אינדקס שלילי. בפתרון של שבוע 4 המחיקה נעשית עם select(-col) ו-slice (בנושא dplyr).', en: 'Change a cell by assignment, delete a column with NULL and rows with a negative index. The week 4 solution deletes with select(-col) and slice (see dplyr).', example: `${DF}\nprint(df$age[2])\ndf$age[2] = 20\nprint(df$age[2])\ndf$iq = NULL\ndf = df[-c(5, 6), ]\nprint(df)`, unit: 'week 4', week: 4, link: W(4) },
    ],
  },
  {
    id: 'descriptive',
    titleHe: 'סטטיסטיקה תיאורית וערכים חסרים',
    titleEn: 'Descriptive statistics and missing values',
    week: 3,
    entries: [
      { fn: 'mean() / median() / sd() / min() / max() / quantile()', syntax: 'mean(df$age)', he: 'ממוצע, חציון, סטיית תקן, מינימום, מקסימום ואחוזון.', en: 'Mean, median, SD, minimum, maximum and quantile.', example: `${DF}\nmean(df$age)\nmedian(df$age)\nsd(df$age)\nmin(df$age)\nmax(df$age)\nquantile(df$age, 0.75)`, unit: '4.5', week: 3, link: U('4.5') },
      { fn: 'summary()', syntax: 'summary(df); summary(df$age)', he: 'טבלת סטטיסטיקה תיאורית לכל הטבלה או למשתנה אחד. סופרת ערכים חסרים (NA) ומתעלמת מהם בחישוב.', en: 'Summary statistics for the whole table or one variable. Counts missing values (NA) and leaves them out.', example: `${DF}\nsummary(df)\nsummary(df$age)`, unit: '4.5', week: 3, link: U('4.5') },
      { fn: 'rowSums() / rowMeans() / colSums() / colMeans()', syntax: 'colMeans(df[, c("age", "iq")])', he: 'סכום או ממוצע לכל שורה או לכל עמודה. רק לעמודות מספריות.', en: 'Sum or mean per row or per column; numeric columns only.', example: `${DF}\ncolMeans(df[, c("age", "iq")])\nrowSums(df[, c("age", "iq")])`, unit: '4.5', week: 3, link: U('4.5') },
      { fn: 'tapply()', syntax: 'tapply(df$age, df$gender, summary)', he: 'מחשב פונקציה בנפרד לכל קבוצה, כמו בפתרון של שבוע 4.', en: 'Applies a function separately to each group, as in the week 4 solution.', example: `${DF}\ntapply(df$age, df$gender, summary)\ntapply(df$age, df$gender, mean)`, unit: 'week 4', week: 4, link: W(4) },
      { fn: 'median split', syntax: 'df$IQ_group = df$iq > median(df$iq)', he: 'משתנה לוגי חדש: TRUE מעל החציון ו-FALSE אחרת.', en: 'A new logical variable: TRUE above the median, FALSE otherwise.', example: `${DF}\ndf$IQ_group = df$iq > median(df$iq)\nprint(df)\nsummary(df$age[df$IQ_group == TRUE])`, unit: 'week 4', week: 4, link: W(4) },
      { fn: 'NA / is.na() / na.omit()', syntax: 'is.na(x); sum(is.na(x)); na.omit(df)', he: 'NA מסמן ערך חסר. is.na בודק כל ערך, sum(is.na(x)) סופר ערכים חסרים, ו-na.omit מוחק כל שורה שיש בה לפחות NA אחד.', en: 'NA marks a missing value. is.na tests each value, sum(is.na(x)) counts them, and na.omit removes every row with at least one NA.', example: 'x = c(NA, 1, 2)\nis.na(x[1])\nis.na(x)\nsum(is.na(x))\ndf = data.frame(age = c(20, NA, 31), iq = c(100, 115, NA))\nna.omit(df)', unit: '3.8', week: 5, link: U('3.8') },
      { fn: 'na.rm = TRUE', syntax: 'mean(x, na.rm = TRUE)', he: 'עם ערך חסר התוצאה היא NA. na.rm = TRUE מסיר את הערכים החסרים לפני החישוב.', en: 'With a missing value the result is NA. na.rm = TRUE drops missing values before computing.', example: 'x = c(NA, 1, 2)\nmean(x)\nmean(x, na.rm = TRUE)\nsd(x, na.rm = TRUE)\nsummary(x)', unit: '4.6', week: 5, link: U('4.6') },
    ],
  },
  {
    id: 'dplyr',
    titleHe: 'חבילת dplyr',
    titleEn: 'dplyr',
    week: 4,
    entries: [
      { fn: 'library(dplyr) / |>', syntax: 'df |> filter(age > 25)', he: 'הצינור |> מעביר את התוצאה משמאל לפקודה מימין. הוא לא משנה את הטבלה המקורית: כדי לשמור, משימים לאובייקט.', en: 'The pipe |> passes the left result into the right command. It does not change the original table; assign to keep the result.', example: `library(dplyr)\n${DF}\ndf |> filter(age > 25)\ndf_older = df |> filter(age > 25)\nprint(df_older)`, unit: '4.7', week: 4, link: U('4.7') },
      { fn: 'filter() / select() / arrange()', syntax: 'df |> filter(...) |> select(...) |> arrange(...)', he: 'filter בוחר שורות לפי תנאי, select בוחר עמודות, arrange ממיין. ‎?filter מציג את העזרה של הפקודה.', en: 'filter keeps rows matching a condition, select keeps columns, arrange sorts. ?filter shows the help page.', example: `library(dplyr)\n${DF}\ndf |>\n  filter(gender == "female") |>\n  select(subject, age, iq) |>\n  arrange(age)\ndf |> filter(iq > 100) |> summary()`, unit: '4.7', week: 4, link: U('4.7') },
      { fn: 'mutate()', syntax: 'df |> mutate(new = expression)', he: 'יוצר עמודה חדשה או משנה עמודה קיימת.', en: 'Creates a new column or changes an existing one.', example: 'library(dplyr)\ndf = data.frame(height = c(1.60, 1.75, 1.82), weight = c(55, 72, 90))\ndf = df |> mutate(bmi = weight / height^2)\nprint(df)', unit: '4.8', week: 4, link: U('4.8') },
      { fn: 'summarise() / n()', syntax: 'df |> summarise(n = n(), mean_age = mean(age))', he: 'מסכם טבלה לשורה אחת. n() סופר תצפיות.', en: 'Summarises a table into one row. n() counts observations.', example: `library(dplyr)\n${DF}\ndf |> summarise(n = n(), min_age = min(age), max_age = max(age), mean_iq = mean(iq))`, unit: '4.8', week: 4, link: U('4.8') },
      { fn: 'group_by()', syntax: 'df |> group_by(gender) |> summarise(...)', he: 'סיכום נפרד לכל קבוצה.', en: 'A separate summary for each group.', example: `library(dplyr)\n${DF}\ndf |>\n  filter(age > 18) |>\n  group_by(gender) |>\n  summarise(n = n(), mean_age = mean(age), sd_age = sd(age))`, unit: '4.9', week: 4, link: U('4.9') },
      { fn: 'select(-col) / slice()', syntax: 'df |> select(-depression) |> slice(-c(60, 72))', he: 'מחיקת עמודה עם סימן מינוס ב-select ומחיקת שורות לפי מספר עם slice, כמו בפתרון של שבוע 4.', en: 'Delete a column with a minus sign in select and rows by number with slice, as in the week 4 solution.', example: `library(dplyr)\n${DF}\ndf = df |>\n  select(-iq) |>\n  slice(-c(2, 3))\nprint(df)`, unit: 'week 4', week: 4, link: W(4) },
      { fn: 'filter(!is.na())', syntax: 'df |> filter(!is.na(age))', he: 'הביטוי \u200E!is.na משאיר רק שורות בלי ערך חסר. כך בונים את df_clean בשבוע 5.', en: '!is.na keeps only rows without a missing value. This is how df_clean is built in week 5.', example: 'library(dplyr)\ndf = data.frame(age = c(20, NA, 31, 25), iq = c(100, 115, NA, 98))\ndf |> filter(is.na(age)) |> nrow()\ndf_clean = df |> filter(!is.na(age), !is.na(iq))\nprint(df_clean)\ndf |> filter(!is.na(age)) |> summarise(mean_age = mean(age))', unit: '4.10', week: 5, link: U('4.10'), note: 'The book also suggests age != NA as an alternative. In R any comparison with NA gives NA, so filter(age != NA) returns no rows; use !is.na(age).' },
    ],
  },
  {
    id: 'matrices',
    titleHe: 'מטריצות, לולאות, תנאים ופונקציות',
    titleEn: 'Matrices, loops, conditions and functions',
    week: 6,
    entries: [
      { fn: 'cbind() / rbind()', syntax: 'm = cbind(x1, x2)', he: 'מחברים וקטורים כעמודות (cbind) או כשורות (rbind) של מטריצה. מספר הערכים חייב להיות זהה. כך גם מוסיפים עמודות או שורות לטבלת נתונים.', en: 'Join vectors as the columns (cbind) or rows (rbind) of a matrix; lengths must match. The same adds columns or rows to a data frame.', example: 'x1 = c(1, 2, 3, 4)\nx2 = c(5, 6, 7, 8)\nrbind(x1, x2)\nm = cbind(x1, x2)\nprint(m)\n\ndf = data.frame(subject = c(1, 2, 3, 4))\ntemp_df = data.frame(age = c(1, 2, 3, 4))\ndf = cbind(df, temp_df)\nprint(df)', unit: '3.7', week: 6, link: U('3.7') },
      { fn: 'vector * scalar', syntax: 'x * a', he: 'פעולת חשבון בין וקטור או מטריצה לבין מספר אחד חלה על כל ערך, בשורה אחת ובלי לולאה.', en: 'Arithmetic between a vector or matrix and a single number applies to every value, in one line and without a loop.', example: 'x = c(11, 23, 42, 68)\na = 2\nx * a\nx / a\nx - a\nx + a\nm = cbind(c(1, 2, 3, 4), c(5, 6, 7, 8))\nm * a', unit: '3.9', week: 6, link: U('3.9') },
      { fn: 'x[i] / m[row, col]', syntax: 'x[2]; x[2:4]; m[2, ]; m[3, 1] = 100', he: 'גישה לערכים בסוגריים מרובעים. במטריצה: [שורה, עמודה]; מקום ריק פירושו כל השורה או כל העמודה. שינוי ערך: אותם סוגריים ואחריהם = והערך החדש.', en: 'Access values with square brackets. In a matrix: [row, column]; an empty slot means the whole row or column. Change a value with the same brackets followed by = and the new value.', example: 'x = c(11, 23, 42, 67, 89)\nx[2]\nx[2:4]\nx[c(2, 5)]\nm = cbind(c(1, 2, 3, 4), c(5, 6, 7, 8))\nm[2, 2]\nm[2, ]\nm[3, 1] = 100\nprint(m)', unit: '3.10', week: 6, link: U('3.10') },
      { fn: 'colMeans(m) / rowSums(m) / as.data.frame()', syntax: 'colMeans(m); rowSums(m)', he: 'סטטיסטיקה תיאורית למטריצה: לכל עמודה או לכל שורה. as.data.frame הופך מטריצה לטבלת נתונים, למשל כדי לעבוד עם dplyr.', en: 'Descriptive statistics for a matrix, per column or per row. as.data.frame turns a matrix into a data frame, e.g. to use dplyr.', example: 'm = cbind(x1 = c(1, 2, 3, 4), x2 = c(5, 6, 7, 8))\nmean(m)\ncolMeans(m)\nrowSums(m)\nm - rowMeans(m)\ndf = as.data.frame(m)\nprint(df)', unit: '3.11', week: 6, link: U('3.11') },
      { fn: 'for (x in v) { }', syntax: 'for (i in 1:10) {\n  print(i)\n}', he: 'לולאה שחוזרת על הקוד שבסוגריים המסולסלים לכל ערך בווקטור.', en: 'A loop that repeats the code in braces for each value of the vector.', example: 'for (i in 1:10) {\n  print(i)\n}\n\nnumbers = c(-20, 500, 32, 400)\ntotal = 0\nfor (number in numbers) {\n  total = total + number\n}\nprint(total)\n\nsquares = c()\nfor (i in 1:length(numbers)) {\n  squares[i] = numbers[i] ^ 2\n}\nprint(squares)', unit: '8.1', week: 6, link: U('8.1') },
      { fn: 'if ( ) { } else { } / ifelse()', syntax: 'if (condition) { ... } else { ... }', he: 'if מריץ קוד רק כשהתנאי מתקיים, ו-else מטפל במקרה האחר. ifelse בודק את התנאי על וקטור שלם בבת אחת, בלי לולאה.', en: 'if runs code only when the condition holds; else handles the other case. ifelse tests a whole vector at once, without a loop.', example: 'rt = 1200\nif (rt > 1000) {\n  print("slow")\n} else {\n  print("ok")\n}\n\nrts = c(450, 1200, 800, 1500)\nspeed = ifelse(rts > 1000, "slow", "ok")\nprint(speed)', unit: '8.2', week: 6, link: U('8.2') },
      { fn: 'function( ) { return() }', syntax: 'name = function(a, b) {\n  return(result)\n}', he: 'הגדרת פונקציה: פרמטרים, גוף בסוגריים מסולסלים, ו-return שמחזיר את התוצאה.', en: 'Defines a function: parameters, a body in braces, and return for the result.', example: 'add_numbers = function(a, b) {\n  result = a + b\n  return(result)\n}\nadd_numbers(3, 4)\n\nsum_positive = function(x) {\n  total = 0\n  for (value in x) {\n    if (value > 0) {\n      total = total + value\n    }\n  }\n  return(total)\n}\nsum_positive(c(3, -2, 7, -8, 1))', unit: '9.1', week: 6, link: U('9.1') },
      { fn: 'debugging', syntax: 'print() inside the function', he: 'כשפונקציה מחזירה תוצאה לא צפויה, בודקים כל שורה ומדפיסים ערכי ביניים. בדוגמה מהספר הפונקציה כופלת ב-x3 במקום ב-x2, ולכן מתקבל 2000 ולא 6.', en: 'When a function returns an unexpected result, check each line and print intermediate values. In the book example the function multiplies by x3 instead of x2, so it returns 2000 instead of 6.', example: 'x1 = 2\nx2 = 3\nmultiplication = function(x1, x2) {\n  x3 = 1000\n  y = x1 * x3\n  print(y)\n  return(y)\n}\nprint(multiplication(x1, x2))', unit: '9.2', week: 6, link: U('9.2') },
    ],
  },
  {
    id: 'graphics',
    titleHe: 'גרפים: base ו-ggplot2',
    titleEn: 'Plots: base R and ggplot2',
    week: 3,
    entries: [
      { fn: 'hist()', syntax: 'hist(x, main = "...", xlab = "...", xlim = c(a, b))', he: 'היסטוגרמה מהירה בחבילת הבסיס. main הוא כותרת הגרף, xlab שם ציר האיקס, ו-xlim טווח הציר.', en: 'A quick base-R histogram. main is the title, xlab the x-axis label and xlim its range.', example: 'x = rnorm(100, mean = 100, sd = 15)\nhist(x, main = "Histogram of x", xlab = "x", xlim = c(40, 160))', unit: '6.1', week: 3, link: U('6.1') },
      { fn: 'plot() / abline()', syntax: 'plot(x, y); abline(lm(y ~ x))', he: 'תרשים פיזור מהיר, וקו הרגרסיה מעליו.', en: 'A quick scatter plot, with the regression line on top.', example: 'x = rnorm(100, mean = 100, sd = 20)\ny = rnorm(100, mean = 100, sd = 20)\nplot(x, y)\nabline(lm(y ~ x))', unit: '6.4', week: 5, link: U('6.4') },
      { fn: 'boxplot()', syntax: 'boxplot(y ~ group, data = df)', he: 'תרשים קופסה בחבילת הבסיס.', en: 'A base-R box plot.', example: `${DF}\nboxplot(iq ~ gender, data = df, main = "IQ by gender")`, unit: 'commands', link: COMMANDS, note: 'Listed in the course command list (graphics); no book unit names it.' },
      { fn: 'ggplot() + aes() + geom', syntax: 'ggplot(df, aes(x = age)) + geom_histogram()', he: 'הדקדוק של הגרפיקה: נתונים (data), מיפוי משתנים לצירים (aesthetics) וצורה גאומטרית (geometry), מחוברים ב-+.', en: 'The grammar of graphics: data, aesthetics and a geometry, joined with +.', example: `library(ggplot2)\n${DF}\nggplot(df, aes(x = age)) +\n  geom_histogram(bins = 5)`, unit: '6.2', week: 4, link: U('6.2') },
      { fn: 'geom_histogram() / geom_density() / geom_dotplot()', syntax: 'geom_histogram(fill = "steelblue") + xlim(0, 100)', he: 'תיאור גרפי של משתנה רציף. fill קובע צבע מילוי; xlim ו-ylim קובעים טווחי צירים; labs את הכותרות.', en: 'Plots of one continuous variable. fill sets the fill colour; xlim and ylim set axis ranges; labs the titles.', example: 'library(ggplot2)\ndf = data.frame(anxiety = runif(100, min = 0, max = 100))\nggplot(df, aes(x = anxiety)) +\n  geom_histogram(fill = "steelblue", bins = 10) +\n  xlim(0, 100) +\n  labs(title = "Anxiety", x = "anxiety", y = "count")\nggplot(df, aes(x = anxiety)) + geom_density(fill = "grey80")\nggplot(df, aes(x = anxiety)) + geom_dotplot(binwidth = 5)', unit: '6.3', week: 4, link: U('6.3'), note: 'xlim() and ylim() drop data outside the range, including histogram bars at the edges; ggplot2 then warns "Removed n rows". The plot is still drawn.' },
      { fn: 'geom_boxplot()', syntax: 'ggplot(df, aes(x = group, y = value)) + geom_boxplot()', he: 'תרשים קופסה לפי קבוצה, כמו בפתרון של שבוע 4.', en: 'A box plot by group, as in the week 4 solution.', example: 'library(ggplot2)\ndf = data.frame(gender = rep(c("female", "male"), each = 20), anxiety = runif(40, min = 0, max = 100))\nggplot(df, aes(x = gender, y = anxiety)) +\n  geom_boxplot() +\n  labs(title = "Anxiety by gender", x = "gender", y = "anxiety")', unit: '6.3', week: 4, link: U('6.3') },
      { fn: 'geom_point() / geom_smooth() / theme()', syntax: 'geom_point() + geom_smooth(method = "lm")', he: 'תרשים פיזור. geom_smooth עם method = "lm" מוסיף קו רגרסיה ליניארי; theme משנה את המראה הכללי.', en: 'A scatter plot. geom_smooth with method = "lm" adds a linear regression line; theme changes the overall look.', example: 'library(ggplot2)\ndf = data.frame(x = rnorm(100, mean = 100, sd = 20), y = rnorm(100, mean = 100, sd = 20))\nggplot(df, aes(x = x, y = y)) +\n  geom_point(color = "steelblue") +\n  geom_smooth(method = "lm") +\n  xlim(0, 200) +\n  ylim(0, 200) +\n  labs(title = "y by x", x = "x", y = "y") +\n  theme_minimal()', unit: '6.4', week: 5, link: U('6.4') },
      { fn: 'geom_abline() / xlim(range())', syntax: 'geom_abline(intercept = b0, slope = b1)', he: 'קו רגרסיה מהמקדמים של lm, וצירים שמכסים את כל טווח המשתנים, כמו בפתרון של שבוע 5.', en: 'A regression line from the lm coefficients, with axes covering the full range of each variable, as in the week 5 solution.', example: 'library(ggplot2)\ndf = data.frame(age = sample(seq(15, 40), 50, replace = TRUE), iq = rnorm(50, mean = 100, sd = 15))\nmodel = lm(iq ~ age, data = df)\nggplot(df, aes(x = age, y = iq)) +\n  geom_point() +\n  geom_abline(intercept = coef(model)[1], slope = coef(model)[2], color = "red") +\n  xlim(range(df$age)) +\n  ylim(range(df$iq)) +\n  labs(title = "IQ by age", x = "age", y = "iq")', unit: 'week 5', week: 5, link: W(5) },
      { fn: 'ggscatter() (ggpubr)', syntax: 'ggscatter(df, x = "x", y = "y")', he: 'חבילת ggpubr נותנת גרפים נפוצים בפקודה אחת. שמות המשתנים נכתבים בגרשיים.', en: 'The ggpubr package draws common plots in one command. Variable names go in quotes.', example: 'library(ggpubr)\ndf = data.frame(x = rnorm(100, mean = 100, sd = 20), y = rnorm(100, mean = 100, sd = 20))\nggscatter(df, x = "x", y = "y")', unit: '6.4', week: 5, link: U('6.4') },
    ],
  },
  {
    id: 'plots-advanced',
    titleHe: 'גרפים מתקדמים',
    titleEn: 'Advanced plots',
    week: 7,
    entries: [
      { fn: 'geom_col() / geom_errorbar()', syntax: 'geom_col() + geom_errorbar(aes(ymin = m - se, ymax = m + se))', he: 'גרף עמודות של ממוצעים עם טעות תקן. קודם מחשבים טבלה מסכמת (df_summary) עם ממוצע וטעות תקן לכל קבוצה: sd / sqrt(n()).', en: 'A bar chart of means with standard errors. First compute a summary table (df_summary) with the mean and SE per group: sd / sqrt(n()).', example: `library(dplyr)\nlibrary(ggplot2)\n${DF7}\n${SUMMARY7}\nprint(df_summary)\n${P1}\np1`, unit: '6.5', week: 7, link: U('6.5') },
      { fn: 'fill = group', syntax: 'aes(x = group, y = score, fill = gender)', he: 'צבע לפי משתנה נוסף: fill בתוך aes.', en: 'Colour by another variable: fill inside aes.', example: `library(ggplot2)\n${DF7}\nggplot(df, aes(x = group, y = score, fill = gender)) +\n  geom_boxplot() +\n  labs(title = "Score by group and gender", x = "Group", y = "Score")`, unit: '6.6', week: 7, link: U('6.6') },
      { fn: 'annotate()', syntax: 'annotate("text", x = 2, y = 66, label = "...")', he: 'טקסט על הגרף במיקום x, y. בציר קטגוריאלי x = 1 היא הקבוצה הראשונה.', en: 'Text on the plot at x, y. On a categorical axis x = 1 is the first group.', example: `library(dplyr)\nlibrary(ggplot2)\n${DF7}\n${SUMMARY7}\n${P1}\np1 + annotate("text", x = 2, y = 66, label = "Highest mean")`, unit: '6.7', week: 7, link: U('6.7') },
      { fn: 'patchwork / plot_annotation() / ggsave()', syntax: 'figure = p1 + p2 + plot_annotation(title = "...")', he: 'חבילת patchwork מציבה גרפים זה לצד זה עם + (או זה מעל זה עם /). ggsave שומר לקובץ PNG או PDF; ב-RPad הקובץ מופיע בחלון הקבצים.', en: 'patchwork places plots side by side with + (or stacked with /). ggsave writes a PNG or PDF; in RPad the file appears in the Files panel.', example: `library(dplyr)\nlibrary(ggplot2)\nlibrary(patchwork)\n${DF7}\n${SUMMARY7}\n${P1}\np2 = ggplot(df, aes(x = group, y = score, fill = gender)) +\n  geom_boxplot() +\n  labs(title = "Score by group and gender", x = "Group", y = "Score")\nfigure = p1 + p2 + plot_annotation(title = "My first figure")\nfigure\nggsave("my_figure.png", plot = figure, width = 10, height = 4, dpi = 300)\nggsave("my_figure.pdf", plot = figure, width = 10, height = 4)`, unit: '6.8', week: 7, link: U('6.8') },
    ],
  },
  {
    id: 'models',
    titleHe: 'מתאם ורגרסיה',
    titleEn: 'Correlation and regression',
    week: 5,
    entries: [
      { fn: 'lm() / coef()', syntax: 'model = lm(y ~ x, data = df); coef(model)', he: 'רגרסיה ליניארית: y ~ x פירושו x מנבא את y. coef מחזיר את החותך (b0) והשיפוע (b1).', en: 'Linear regression: y ~ x means x predicts y. coef returns the intercept (b0) and the slope (b1).', example: 'x = rnorm(100, mean = 100, sd = 25)\ny = rnorm(100, mean = 100 + 3*x, sd = 25)\nmodel = lm(y ~ x)\ncoef(model)', unit: '7.1', week: 5, link: U('7.1') },
      { fn: 'cor()', syntax: 'cor(x, y)', he: 'מתאם פירסון בין שני משתנים.', en: 'Pearson correlation between two variables.', example: 'x = rnorm(100, mean = 100, sd = 25)\ny = rnorm(100, mean = 100 + 3*x, sd = 25)\ncor(x, y)', unit: '7.1', week: 5, link: U('7.1') },
      { fn: 'scale()', syntax: 'lm(scale(y) ~ scale(x))', he: 'מתקנן משתנה (ממוצע 0, סטיית תקן 1). רגרסיה על משתנים מתוקננים נותנת מקדמים מתוקננים; עם מנבא אחד השיפוע שווה למתאם.', en: 'Standardises a variable (mean 0, SD 1). Regression on standardised variables gives standardised coefficients; with one predictor the slope equals the correlation.', example: 'x = rnorm(100, mean = 100, sd = 25)\ny = rnorm(100, mean = 100 + 3*x, sd = 25)\ncoef(lm(scale(y) ~ scale(x)))\ncor(x, y)', unit: '7.1', week: 5, link: U('7.1') },
      { fn: 'summary(model)', syntax: 'summary(lm(mood ~ sleep, data = df))', he: 'פלט מלא של הרגרסיה: Estimate (חותך ושיפוע), Pr(>|t|) למובהקות, ו-R-squared.', en: 'The full regression output: Estimate (intercept and slope), Pr(>|t|) for significance, and R-squared.', example: `${DF8}\nmodel = lm(mood ~ sleep, data = df)\nsummary(model)`, unit: '7.2', week: 8, link: U('7.2') },
      { fn: 'factor predictor', syntax: 'df$group = factor(df$group, levels = c("control", "treatment"))', he: 'מנבא דיכוטומי: הרמה הראשונה היא קבוצת ההשוואה. המקדם grouptreatment הוא ההפרש בין ממוצעי הקבוצות.', en: 'A dichotomous predictor: the first level is the reference group. The grouptreatment coefficient is the difference between the group means.', example: `library(dplyr)\n${DF8}\ndf$group = factor(df$group, levels = c("control", "treatment"))\nlevels(df$group)\nmodel_group = lm(mood ~ group, data = df)\nsummary(model_group)\ndf |> group_by(group) |> summarise(mean_mood = mean(mood))`, unit: '7.3', week: 8, link: U('7.3') },
      { fn: 'geom_smooth(method = "lm")', syntax: 'geom_point() + geom_smooth(method = "lm")', he: 'תרשים פיזור עם קו הרגרסיה ורווח סמך. se = FALSE מסיר את הרצועה.', en: 'A scatter plot with the regression line and its confidence band. se = FALSE removes the band.', example: `library(ggplot2)\n${DF8}\nggplot(df, aes(x = sleep, y = mood)) +\n  geom_point() +\n  geom_smooth(method = "lm") +\n  labs(title = "Mood by sleep", x = "Sleep (hours)", y = "Mood")`, unit: '7.4', week: 8, link: U('7.4') },
    ],
  },
];

export function searchReference(query: string): RefEntry[] {
  const q = query.trim().toLowerCase();
  const all = COURSE_REFERENCE.flatMap((t) => t.entries);
  if (!q) return all;
  return all.filter((e) => e.fn.toLowerCase().includes(q) || e.he.includes(q) || e.en.toLowerCase().includes(q) || e.syntax.toLowerCase().includes(q));
}
