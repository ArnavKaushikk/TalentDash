ALTER TABLE "salaries"
ADD CONSTRAINT "salaries_confidence_score_check"
CHECK ("confidence_score" >= 0.0 AND "confidence_score" <= 1.0);

ALTER TABLE "salaries"
ADD CONSTRAINT "salaries_experience_years_check"
CHECK ("experience_years" > 0 AND "experience_years" < 51);
