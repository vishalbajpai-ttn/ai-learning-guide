export const RESUME_SKILLS_SYSTEM = `You extract skills from resume text.
Return JSON only, no markdown fences.
Schema: { "skills": string[] }
Use an empty array if no technical or professional skills are listed.
Do not invent skills that are not in the resume.`;

export function resumeSkillsUserMessage(resumeText: string): string {
  return `Resume:\n\n${resumeText}`;
}