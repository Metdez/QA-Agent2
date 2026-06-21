# AWS Architecture

- Status: accepted
- Deciders: Konrad, Stamati
- Date: 2025-10-15

## Context and Problem Statement

Currently APIs are not secured, and the current structure hard to secure, to understand and to modify.
Monoliths make sense, to share logic, simplify operations, and use frameworks providing better DX.

## Decision Drivers

- Security by default
- Velocity experimenting new features
- Code sharing and reusability
- Creating background workflows seamlessly
- Approachability and understandability
- Ease of operation (deployment, observability...)
- Costs
- Performance
- Future user-permissions
- Current scale: 5-50 users ~30 minutes/day usage
- What vector storage are we going to use? see [related ARD](./2025-10-10-vector-database.md).

## Considered Options

- Keeping current AWS Lambdas
  - Either secured individually through the API Gateway
  - Or not exposed and used through AWS SDK.
- Python Monolith on Lambda
- Multiple Python lambdas managed with Terraform
- Multiple Python lambdas managed with the serverless framework
- Python monolith API on Vercel
- Python monolith API on AWS App Runner

## Decision Outcome

Chosen option: "Python Monolith on Lambda", because it best addresses the security requirements through centralized token validation while optimizing for our current low-volume usage. The serverless pricing model is extremely cost-effective at this scale, paying only for actual usage. The centralized architecture simplifies security management, enables fast feature development, and provides easy code sharing. As usage grows, we can migrate to AWS App Runner or similar platforms for always-on instances with

### Positive Consequences

- Centralized security management through single token validation point
- Fast feature development with easy API creation and code reuse across the codebase
- Extremely low costs at current usage volume (pay only for ~10 min/day)
- Built-in AWS ecosystem integration
- Framework-based development (FastAPI/Flask) with validation and auto-documentation
- Low vendor lock-in through portable Python framework
- Clear migration path to App Runner as volume scales
- Can still leverage separate Lambdas for specific CPU-intensive tasks if needed

### Negative Consequences

- Cold starts for infrequent API calls (acceptable at current volume)
- Time-based pricing becomes suboptimal at higher volumes with IO-heavy workloads
- Requires Infrastructure-as-Code setup (CDK/Terraform/Serverless)
- Need to plan migration to App Runner when volume justifies always-on instances

## Pros and Cons of the Options

### Keeping current separate AWS Lambdas

- Good, because cheap, especially for short-lived CPU-intensive tasks,
- Bad, because not optimized for IO-heavy workflows (which is 90% what we have).
- Bad, because hard to share code between services, and lambdas calling each other multiplies the time-based costs
- Bad, because complex configuration and deployment
- Bad, because vendor lock-in in AWS
- Bad, because complex security: lambdas cannot use each other as they're restricted by their own security rules

### Python Monolith on Lambda

- Good, because very easy to create new APIs
- Good, because security can be managed in a single place, validating Clerk tokens
- Good, because different code modules can be reused very easily across all the codebase
- Good, because using a Python framework for the HTTP API provides validation, auto-documentation
- Good, because no vendor lock-in (portable framework)
- Good, because extremely cheap at low volumes - pay only for actual usage time
- Bad, because cold starts may occur with infrequent use (typically <1 second)
- Bad, because pricing based on time, so not optimal for IO-heavy functions at scale
- Bad, because becomes expensive compared to App Runner at higher request volumes
- Good, because clear migration path to App Runner as scale increases

### Monolith on Vercel (Fluid)

Similar as above, but with these differences:

- Good, because pricing is IO-optimized: depends on CPU usage and not time.
  - Good, because instances are reused to handle many HTTP requests concurrently
  - Although we need to make sure the Python code handles concurrency correctly
  - We can still run CPU-extensive tasks externally in Lambdas
- Good, because comes with observability, CI/CD
- Bad, because bundle size is limited to 250MB -> **dealbreaker**
- Bad, because additional dev seats on Vercel are $20/mo/seat (kind of irrelevant)

### Monolith on non-serverless platforms

- On services like AWS App Runner
- Good, because there's always at least one instance running meaning no cold starts and we can listen for message queues,
- Good, because instances are shared for multiple HTTP requests,
- Bad, because price is higher for low volume of requests
- It is suitable once we have a higher volume of requests

## Summary

| Decision Driver            | Current AWS Lambdas                            | Monolith on Lambda        | Monolith on Vercel              | Monolith on App Runner          |
| -------------------------- | ---------------------------------------------- | ------------------------- | ------------------------------- | ------------------------------- |
| **Security by default**    | Complex, each lambda needs individual security | Centralized, single place | Centralized, single place       | Centralized, single place       |
| **Velocity experimenting** | Slow, complex setup                            | Easy to add APIs          | Easy to add APIs                | Easy to add APIs                |
| **Code sharing**           | Difficult, increases costs                     | Easy, shared codebase     | Easy, shared codebase           | Easy, shared codebase           |
| **Background workflows**   | Expensive when chaining                        | Seamless internal calls   | Seamless internal calls         | Seamless internal calls         |
| **Approachability**        | Complex configuration                          | Framework-based, clear    | Framework-based, clear          | Framework-based, clear          |
| **Ease of operation**      | Complex deployment                             | IaC manageable            | Built-in CI/CD, observability   | IaC manageable                  |
| **Costs**                  | Low for short CPU tasks                        | Very low at current scale | IO-optimized, CPU-based pricing | Higher, always-on instance      |
| **Performance**            | Not IO-optimized (90% of use)                  | Cold starts, time-based   | IO-optimized, concurrent reuse  | No cold starts, shared instance |
| **Future permissions**     | Hard to implement                              | Manageable centrally      | Manageable centrally            | Manageable centrally            |
| **Vendor lock-in**         | High (AWS-specific)                            | Low (portable framework)  | Low (portable framework)        | Low (portable framework)        |
| **Current scale fit**      | Workable but complex                           | ✅ Optimal for low volume | ❌ 250MB bundle limit           | Expensive at low volume         |
