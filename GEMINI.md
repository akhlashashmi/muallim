# Project Context: AI Speech Acts Learning Chatbot

We are building a web-based AI learning chatbot for college students (Intermediate / College level) in Pakistan as part of a research study investigating AI chatbot-based learning for pragmatics speech acts.

## Core Learning Scope

The chatbot teaches specifically three Pragmatics speech acts for the specified target language:

1. Request
2. Refusal
3. Apology

The application must remain focused on these three speech acts and should not introduce unrelated learning topics unless explicitly required.

## Application Modes

### Learning Mode

Learning Mode teaches students through:

- Clear explanations of the selected speech act
- Real-life and culturally understandable scenarios
- Examples and model responses
- Guided practice
- Interactive chatbot conversations
- Context-sensitive explanations of politeness, directness, formality, and appropriateness

The chatbot should act as a patient, supportive language tutor suitable for Pakistani college students with varying language proficiency levels.

### Assessment Mode

Assessment Mode evaluates the student's ability to use speech acts appropriately in realistic situations.

The expected flow is:

1. Present a scenario.
2. Ask the student to respond in the specified target language.
3. Save the student's original response.
4. Send the scenario, context, student level, and response to the AI evaluation service.
5. Return structured feedback.
6. Identify strengths and possible improvements.
7. Show an appropriate model response where relevant.
8. Determine the next difficulty level or activity based on defined performance criteria.
9. Save the complete assessment record for research analysis.

The system must distinguish grammatical correctness from pragmatic appropriateness and should accept valid alternative responses rather than treating only one model answer as correct.

## Target Users

- College students in Pakistan (Intermediate / College level)
- Students with different proficiency levels
- Students using desktop computers in a computer lab
- A researcher/facilitator who supervises sessions and analyzes the collected data

The interface should be clear, accessible, modern, and suitable for college-level students. Use realistic situations such as classroom interactions, asking classmates for notes, speaking with teachers, refusing invitations, apologizing for being late, and requesting assistance.

Avoid stereotypes and do not assume every Pakistani student has the same cultural or linguistic background.

## Main Interface

Create a polished, modern educational chatbot interface with:

- A persistent sidebar
- Home dashboard
- Learning Mode
- Assessment Mode
- Chat History
- Settings
- Student profile and Student ID area
- Main conversation area
- Persistent chat input area

The design should be calm, professional, approachable, and easy to navigate. Use clear typography, sufficient spacing, accessible contrast, and a consistent component system.

## Home Dashboard

The dashboard should include:

- A personalized student greeting
- Learning Mode card
- Assessment Mode card
- Overview of Request, Refusal, and Apology
- Optional progress indicators
- Continue-learning functionality when appropriate

Do not overwhelm students with unnecessary features.

## Chat Interface

The conversation interface should support:

- AI messages and student messages with clear visual separation
- Scenario cards
- Explanation blocks
- Model response cards
- Structured feedback cards
- Score or performance summaries
- Loading states
- Error states
- Disabled states
- Text input and send controls
- Audio calling controls

The chat layout should remain consistent between Learning Mode and Assessment Mode while clearly showing which mode and speech act are currently active.

## Audio Calling Requirement

The audio-call feature is launched from the chat input area.

When the student presses the audio-call button:

- Only the bottom input area should transform into the audio-call interface.
- The sidebar must remain unchanged.
- The chat messages must remain unchanged.
- The conversation header must remain unchanged.
- The current scroll position should be preserved.
- The audio interface should show a call status, elapsed timer, audio activity/waveform indicator, microphone status, and an end/cancel button.
- When the call ends or is cancelled, the input area should return to its previous state.
- The timer must begin only after the audio session has successfully started.
- Audio errors must be recoverable and must not cause the loss of the conversation or student response.
- Do not visually imply that an audio call is active before the application confirms that it has started.

## Adaptive Learning

Adaptive learning is mandatory.

The next scenario or activity should be selected according to the student's individual performance and defined progression rules.

Possible difficulty dimensions include:

- Familiar versus unfamiliar contexts
- Informal versus formal relationships
- Direct versus indirect language
- Basic versus more complex pragmatic requirements
- Guided prompts versus independent responses

The adaptive system must be predictable, auditable, and based on clearly defined criteria. Do not change difficulty using an unexplained or arbitrary score.

## Research Data Requirements

Every relevant student interaction must be saved reliably.

Store at least:

- Student ID or privacy-preserving participant identifier
- Session ID
- Speech act type
- Learning or assessment mode
- Scenario
- Student's original response
- AI evaluation
- Feedback shown to the student
- Score according to the approved rubric
- Performance level
- Difficulty level or dimensions
- Timestamp
- Attempt number
- Evaluation/prompt version where relevant

Original student responses must be preserved separately from AI-generated feedback. Records should not be lost if the AI service fails.

The system should support:

- Reliable database writes
- Secure access control
- Student data isolation
- Export for research analysis
- Retry and recovery mechanisms
- Duplicate-submission prevention
- Logging of evaluation failures
- Testing for at least 20 simultaneous users

AI-generated evaluations should not automatically be treated as ground truth. The research workflow should include an appropriate validation, calibration, or human-review process.

## AI Evaluation Requirements

Use structured AI output rather than relying only on free-form text.

The evaluation should consider:

- Intended speech act
- Scenario and context
- Relationship between speakers
- Politeness and directness where relevant
- Pragmatic components expected by the rubric
- Student's current proficiency level
- Acceptable alternative expressions

Validate AI output before saving it. Handle malformed responses, timeouts, rate limits, and API failures without losing the student's original submission.

## Settings

Settings should remain simple and include only relevant options, such as:

- Student account information
- Student ID
- Audio preferences
- Notification preferences, if required
- Accessibility preferences
- Logout

Students must not be able to edit assessment results, delete research records, or modify study parameters.

## Chat History

Chat History should allow students to:

- View previous conversations
- See the speech act and mode
- See date and time
- Search conversations
- Filter by speech act
- Open previous conversations
- Review original messages without altering research records

Reviewing an old assessment should be different from starting a new assessment attempt.

## Design and Engineering Principles

- Prioritize educational clarity over decorative complexity.
- Keep the scope limited to Request, Refusal, and Apology.
- Make the UI suitable for college students.
- Use realistic and understandable scenarios.
- Keep Learning Mode and Assessment Mode clearly distinguishable.
- Preserve student responses and research data reliably.
- Make every important state visible: loading, success, failure, empty, disabled, and active.
- Use reusable components and consistent spacing.
- Make the application keyboard-friendly and accessible.
- Protect student privacy and research data.
- Do not make unsupported claims that AI is better than human teachers; the system should support an empirical investigation.
- Implement features in a reliable, testable, and maintainable way.

## Overall Product Goal

Build a polished, intuitive, reliable, and research-oriented AI educational chatbot that teaches pragmatic speech acts through adaptive learning and contextual practice. Students should always understand:

- Where they are
- What they are learning
- What they need to do
- Why the chatbot is giving feedback
- What they should do next

The application should feel like a dedicated educational learning environment, not a generic AI chat interface.
