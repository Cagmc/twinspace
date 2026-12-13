# Working on Twinspace

These instructions apply to the entire repository.

## Project philosophy

Twinspace is a personal proof of concept. Assume one user and low traffic unless the request says otherwise. Optimize for readability, maintainability, and rapid experimentation.

- Choose the simplest solution that fully solves the current problem.
- Build only what the request requires. Avoid speculative features, scaling infrastructure, and premature optimization.
- Allow a little duplication until a shared abstraction makes the code easier to understand.

## Code quality and architecture

- Write self-explanatory code with descriptive names. Do not add code comments or XML documentation.
- Keep methods focused. Prefer early returns, shallow nesting, immutable data, and pure functions where practical.
- Separate business logic from presentation, infrastructure, and external services. Make dependencies explicit and prefer composition over inheritance.
- Use interfaces for replaceable dependencies, external integrations, and boundaries that need isolation in tests. Avoid creating an interface for every class.
- Add layers and patterns only when a concrete requirement justifies them. This includes CQRS, mediator frameworks, generic repositories, microservices, and event buses.

## Modern development

- Use the latest stable language features, framework capabilities, and official practices compatible with the project's stack. Adopt features that improve clarity or reduce complexity.
- Check current official documentation for unfamiliar or evolving APIs. Avoid deprecated APIs and legacy patterns. Use preview features only when explicitly requested.
- Prefer built-in capabilities over third-party libraries. Keep dependency and framework upgrades relevant to the task.

### Backend

- Write idiomatic, strongly typed C# and keep nullable reference types enabled.
- Prefer built-in .NET dependency injection, configuration, and serialization.
- Use asynchronous APIs for asynchronous work and propagate cancellation tokens where supported.

### Frontend

- Follow the selected framework's current recommendations. Prefer native browser capabilities and semantic HTML.
- Keep components focused and composable. Keep state local where practical and avoid unnecessary global state management and component libraries.
- Build responsive, accessible interfaces and handle loading, empty, and error states explicitly.
