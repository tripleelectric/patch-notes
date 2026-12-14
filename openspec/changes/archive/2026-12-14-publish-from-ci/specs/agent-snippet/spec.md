# Spec Delta

## MODIFIED Requirements

### Requirement: Media and limits in instructions
The block SHALL explain media references with the supported extensions, SHALL state that the entry is committed with the change and gets its version when the branch is merged, without a release step, and SHALL forbid a `status` field and editing entries in version directories. It SHALL NOT mention publishing.

#### Scenario: Rules present
- **WHEN** the snippet is printed
- **THEN** it lists `.png` and `.webm`, mentions `status`, and mentions neither `patchnotes release`, `patchnotes publish` nor `unreleased`
