import { prisma } from './db.js';
import { topicOrder } from './curriculum.js';
import { hashPassword } from './passwords.js';
import { emailSchema, passwordSchema } from './validation.js';

function lessonContent(topic) {
  return {
    title: topic.title,
    area: topic.area,
    level: topic.level,
    minutes: topic.minutes,
    summary: topic.summary,
    whyItMatters: topic.whyItMatters,
    simple: topic.simple,
    deep: topic.deep,
    workedExample: topic.workedExample,
    exercise: topic.exercise,
    mistakes: topic.mistakes,
    diagram: topic.diagram,
    diagramCaption: topic.diagramCaption,
    visualSteps: topic.visualSteps,
    glossary: topic.glossary,
    resources: topic.resources,
  };
}

export async function seedTopics(topics) {
  const summary = { created: 0, updated: 0, prerequisites: 0, questions: 0 };
  const idBySlug = new Map();

  for (const topic of topics) {
    const metadata = {
      title: topic.title,
      area: topic.area,
      level: topic.level,
      minutes: topic.minutes,
      summary: topic.summary,
      sortOrder: topicOrder(topic.slug),
      content: lessonContent(topic),
    };
    const existing = await prisma.topic.findUnique({ where: { slug: topic.slug } });
    const record = existing
      ? await prisma.topic.update({
          where: { id: existing.id },
          data: metadata,
        })
      : await prisma.topic.create({
          data: {
            slug: topic.slug,
            status: 'PUBLISHED',
            publishedAt: new Date(),
            ...metadata,
          },
        });
    if (existing) summary.updated += 1;
    else summary.created += 1;
    idBySlug.set(topic.slug, record.id);
  }

  for (const topic of topics) {
    const topicId = idBySlug.get(topic.slug);
    const prerequisiteIds = topic.prerequisites.map((slug) => {
      const id = idBySlug.get(slug);
      if (!id) {
        throw new Error(
          `Topic "${topic.slug}" lists prerequisite "${slug}" which is not in the seeded content.`,
        );
      }
      return id;
    });
    await prisma.topicPrerequisite.deleteMany({ where: { topicId } });
    if (prerequisiteIds.length > 0) {
      await prisma.topicPrerequisite.createMany({
        data: prerequisiteIds.map((prerequisiteId) => ({ topicId, prerequisiteId })),
      });
      summary.prerequisites += prerequisiteIds.length;
    }

    const stableIds = topic.quiz.map((question) => question.id);
    await prisma.quizQuestion.deleteMany({
      where: { topicId, stableId: { notIn: stableIds } },
    });
    for (const question of topic.quiz) {
      const data = {
        question: question.question,
        choices: question.choices,
        answer: question.answer,
        explanation: question.explanation,
      };
      await prisma.quizQuestion.upsert({
        where: { topicId_stableId: { topicId, stableId: question.id } },
        update: data,
        create: { topicId, stableId: question.id, ...data },
      });
      summary.questions += 1;
    }
  }

  return summary;
}

export async function seedAdmin({ email, password, name, forceReset = false }) {
  const parsedEmail = emailSchema.parse(email);
  const existing = await prisma.user.findUnique({ where: { email: parsedEmail } });
  if (existing) {
    const data = { role: 'ADMIN' };
    if (forceReset) {
      data.passwordHash = await hashPassword(passwordSchema.parse(password));
      data.sessionVersion = { increment: 1 };
      data.disabledAt = null;
    }
    await prisma.user.update({ where: { id: existing.id }, data });
    return {
      created: false,
      promoted: existing.role !== 'ADMIN',
      passwordReset: forceReset,
      email: parsedEmail,
    };
  }
  if (!password) throw new Error('ADMIN_PASSWORD is required to create the first admin.');
  const passwordHash = await hashPassword(passwordSchema.parse(password));
  await prisma.user.create({
    data: {
      email: parsedEmail,
      name: name || 'Administrator',
      passwordHash,
      role: 'ADMIN',
    },
  });
  return { created: true, promoted: false, passwordReset: false, email: parsedEmail };
}
