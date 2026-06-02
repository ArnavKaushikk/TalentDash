This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

This is a project that was built during a trial task at Ai Signal. The application is called TalentDash which is a career intelligence system built using PERN stack along with next.js for routing and redis for caching. What the application basically does is... Imagine you are a software engineer who just received a job offer. Before you accept, you need to answer a few critical questions with absolute certainty:

Is this offer fair for my specific experience level?

How does the compensation at this company compare to a competitor for the exact same tier?

What is the verified data regarding work hours, tech stack, and interview structures there? 

TalentDash answers these questions by serving clean, standardized facts, completely eliminating vague opinion columns or unhelpful 5-star ratings.

The platform collects messy, unstructured career data from multiple sources (user submissions, web scrapers, raw datasets) and funnels it through a strict data pipeline to make it clean and unified.

[Messy Raw Inputs]                                 [TalentDash Core Engine]                 [Decision-Ready Data]
"GOOGLE", "Google India", "google" ---------> [ Text Normalization & Slugs ] ---------> Company ID: "google"
"Senior Engineer", "L5", "SDE-3"  ---------> [ Strict Level Standardization ] --------> Level Enum: L5
Client-submitted Total Compensation ---------> [ Server-Side Recomputation ] ---------> Base + Bonus + Stock (Calculated)
Text Normalization & Company Aliasing: A user might type "GOOGLE", "google", or "Google India". TalentDash passes this raw text through a normalization engine to strip corporate suffixes (like "Pvt Ltd" or "Inc") and map them to a single, lowercase canonical database company slug ("google").

Level Standardization: Engineering titles vary wildly across the industry. TalentDash maps messy structural tiers into a non-negotiable database Enum system (e.g., L3, L4, L5, SDE_I, SDE_II, Staff), allowing accurate apples-to-apples comparisons.

Data Integrity Over Trust: The system never trusts client-side arithmetic. When compensation data is ingested, it automatically strips the submitted total and strictly recomputes the total compensation on the server layer using the base smallest currency units (like paise for INR or cents for USD):

Total Compensation=Base Salary+Bonus+Stock


I worked on the backend portion of this project 

(currently In development)

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.



Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
