/**
 * R script template with the header format of the current course site
 * (nitzanshahar.github.io/general-code-course-psy-tau): the weekly assignments
 * ask for the course name, the week, the student's name and ID, followed by
 * #### SECTION #### headings with numbered # comments. The body follows the
 * published week 2 R solution.
 */
export function courseTemplate(opts: { week?: number; student?: string; studentId?: string } = {}): string {
  const week = opts.week ?? 2;
  const student = opts.student?.trim() || '< First Name > < Last Name >';
  const studentId = opts.studentId?.trim() || '< 123456789 >';
  return `# Foundations of programming for empirical science
# Week ${week}
# assignment by ${student}, id ${studentId}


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


#### DESCRIBE DATA ####

# 1. Summary statistics
summary(df)


#### SAVE ####

# 1. Save as CSV (row.names = FALSE: do not save the row numbers as an extra column)
write.csv(df, "data.csv", row.names = FALSE)
`;
}

/**
 * Python script template with the header format of the current course site
 * (nitzanshahar.github.io/general-code-course-psy-tau, weekly assignments):
 * course name, week, student name and id, then #### SECTION #### headings
 * with numbered # comments. The body follows the published week 2 solution.
 */
export function pythonTemplate(opts: { week?: number; student?: string; studentId?: string } = {}): string {
  const week = opts.week ?? 2;
  const student = opts.student?.trim() || '< First Name > < Last Name >';
  const studentId = opts.studentId?.trim() || '< 123456789 >';
  return `# Foundations of programming for empirical science
# Week ${week}
# assignment by ${student}, id ${studentId}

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


#### DESCRIBE DATA ####

# 1. Summary statistics
print(df.describe())


#### SAVE ####

# 1. Save as CSV (index=False: do not save the row numbers as an extra column)
df.to_csv("data.csv", index=False)
`;
}
