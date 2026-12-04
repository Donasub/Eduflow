import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { run, uid, newInviteCode, UPLOAD_DIR, tx } from './db.ts';
import { hashPassword } from './auth.ts';
import { TEMPLATES } from './routes/workspaces.ts';

const PASSWORD = 'demo1234';
const INSTITUTION = 'Lagoon City University (demo)';

const day = 86400_000;
const at = (daysFromNow: number, hour = 10) => {
  const d = new Date(Date.now() + daysFromNow * day);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};
const dateOnly = (daysFromNow: number) => new Date(Date.now() + daysFromNow * day).toISOString().slice(0, 10);

// ---------------------------------------------------------------- PDF generation

const PARAS = [
  'The rapid growth of digital infrastructure across West Africa has created new opportunities to rethink how {topic} is approached. Despite this progress, many institutions continue to rely on manual processes that are slow, expensive and difficult to audit.',
  'This study is motivated by a practical problem observed during preliminary fieldwork: stakeholders consistently reported that existing approaches to {topic} are fragmented, poorly documented and dependent on a small number of individuals.',
  'The primary aim of this work is to design, implement and evaluate an approach to {topic} that is affordable, reliable under intermittent connectivity, and usable by people with limited technical training.',
  'Previous studies have examined related problems in East Africa and South Asia (Mensah, 2021; Rao & Iyer, 2019). However, few of these studies account for the cost constraints and infrastructure realities common in Nigerian settings.',
  'A mixed-methods design was adopted. Quantitative data were collected through a structured questionnaire administered to 214 respondents, while qualitative insights were drawn from twelve semi-structured interviews with practitioners.',
  'Data were analysed using descriptive statistics and thematic analysis. Reliability of the questionnaire was confirmed with a Cronbach alpha of 0.81, which exceeds the commonly accepted threshold of 0.70.',
  'The findings indicate a strong relationship between perceived ease of use and sustained adoption. Respondents who received hands-on orientation were 2.4 times more likely to continue using the system after the first month.',
  'Cost emerged as the most frequently cited barrier. Several participants noted that recurring expenses, rather than initial set-up costs, determined whether an intervention survived beyond the pilot stage.',
  'It is therefore recommended that future deployments prioritise low recurring costs, offline-first operation and local technical support. Partnerships with existing community structures may further improve uptake.',
  'This chapter has presented the background and rationale for the study. The next chapter reviews the relevant literature and situates the present work within existing theoretical frameworks.',
  'The scope of the study is limited to institutions within Lagos and Ogun States. While this constrains generalisability, it allows for a deeper understanding of context-specific factors that influence {topic}.',
  'Ethical approval was obtained from the departmental research committee. All participants gave informed consent, and responses were anonymised before analysis to protect confidentiality.',
];

const SECTIONS: Record<string, string[]> = {
  Proposal: ['Background', 'Statement of the Problem', 'Aim and Objectives', 'Proposed Methodology'],
  'Chapter 1': ['1.1 Background to the Study', '1.2 Statement of the Problem', '1.3 Aim and Objectives', '1.4 Scope and Limitations', '1.5 Significance of the Study'],
  'Chapter 2': ['2.1 Introduction', '2.2 Conceptual Review', '2.3 Theoretical Framework', '2.4 Empirical Review', '2.5 Summary of Gaps'],
  Outline: ['Working Title', 'Research Questions', 'Planned Sections'],
};

interface LineBox {
  y: number; // distance from top of page in points (baseline)
  x0: number;
  x1: number;
}

async function makePdf(opts: { topic: string; author: string; matric: string; milestone: string; sectionKey: string; paragraphsPerSection: number }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${opts.milestone} - ${opts.topic}`);
  pdf.setAuthor(opts.author);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const W = 595.28;
  const H = 841.89;
  const M = 72;
  const size = 12;
  const lh = 19;
  const pages: LineBox[][] = [];

  // Cover page
  let page = pdf.addPage([W, H]);
  pages.push([]);
  const center = (text: string, y: number, font = serif, s = 13) => {
    const w = font.widthOfTextAtSize(text, s);
    page.drawText(text, { x: (W - w) / 2, y: H - y, size: s, font });
  };
  center(INSTITUTION.toUpperCase(), 120, bold, 13);
  center('Department of Computer Science', 142);
  const titleWords = opts.topic.toUpperCase().split(' ');
  let tl = '';
  let ty = 300;
  for (const word of titleWords) {
    if (bold.widthOfTextAtSize(`${tl} ${word}`, 17) > W - 2 * M) {
      center(tl.trim(), ty, bold, 17);
      ty += 26;
      tl = '';
    }
    tl += ` ${word}`;
  }
  center(tl.trim(), ty, bold, 17);
  center(opts.milestone.toUpperCase(), ty + 60, serif, 14);
  center('BY', 520);
  center(opts.author.toUpperCase(), 545, bold, 13);
  center(`(${opts.matric})`, 565);
  center('Submitted via EduFlow, no printing required', 760, serif, 10);

  // Body
  const sections = SECTIONS[opts.sectionKey] ?? SECTIONS['Chapter 1'];
  let y = M;
  page = pdf.addPage([W, H]);
  pages.push([]);
  let pIdx = 0;
  const newPage = () => {
    page = pdf.addPage([W, H]);
    pages.push([]);
    y = M;
  };
  const header = opts.milestone.toUpperCase();
  page.drawText(header, { x: (W - bold.widthOfTextAtSize(header, 14)) / 2, y: H - y - 14, size: 14, font: bold });
  y += 46;
  for (const heading of sections) {
    if (y > H - M - 80) newPage();
    page.drawText(heading, { x: M, y: H - y, size: 12.5, font: bold });
    y += lh + 6;
    for (let k = 0; k < opts.paragraphsPerSection; k++) {
      const text = PARAS[pIdx++ % PARAS.length].replaceAll('{topic}', opts.topic.toLowerCase());
      const words = text.split(' ');
      let line = '';
      const flush = (last: boolean) => {
        if (y > H - M) newPage();
        const lineText = line.trim();
        page.drawText(lineText, { x: M, y: H - y, size, font: serif });
        pages[pages.length - 1].push({ y, x0: M, x1: M + serif.widthOfTextAtSize(lineText, size) });
        y += lh;
        line = '';
        if (last) y += 8;
      };
      for (const w of words) {
        if (serif.widthOfTextAtSize(`${line} ${w}`, size) > W - 2 * M) flush(false);
        line += ` ${w}`;
      }
      flush(true);
    }
    y += 6;
  }
  pdf.getPages().forEach((p, i) => {
    if (i === 0) return;
    const label = String(i);
    p.drawText(label, { x: (W - serif.widthOfTextAtSize(label, 10)) / 2, y: 36, size: 10, font: serif, color: rgb(0.3, 0.3, 0.3) });
  });
  const bytes = await pdf.save();
  return { bytes, pageCount: pdf.getPageCount(), pages, unit: 1000 / W };
}

// ---------------------------------------------------------------- seed

export async function seedDemo() {
  const subDir = path.join(UPLOAD_DIR, 'submissions');
  fs.mkdirSync(subDir, { recursive: true });
  const pw = hashPassword(PASSWORD);

  const users = {
    amina: { id: uid(), name: 'Dr. Amina Okon', email: 'lecturer@demo.eduflow.africa', role: 'lecturer', matric: '', dept: 'Computer Science' },
    kwame: { id: uid(), name: 'Prof. Kwame Mensah', email: 'kwame.mensah@demo.eduflow.africa', role: 'lecturer', matric: '', dept: 'Computer Science' },
    chinedu: { id: uid(), name: 'Chinedu Eze', email: 'student@demo.eduflow.africa', role: 'student', matric: 'CSC/21/0457', dept: 'Computer Science' },
    fatimah: { id: uid(), name: 'Fatimah Bello', email: 'fatimah.bello@demo.eduflow.africa', role: 'student', matric: 'CSC/21/0112', dept: 'Computer Science' },
    samuel: { id: uid(), name: 'Samuel Adeyemi', email: 'samuel.adeyemi@demo.eduflow.africa', role: 'student', matric: 'CSC/21/0388', dept: 'Computer Science' },
    ngozi: { id: uid(), name: 'Ngozi Obi', email: 'ngozi.obi@demo.eduflow.africa', role: 'student', matric: 'CSC/21/0274', dept: 'Computer Science' },
    tunde: { id: uid(), name: 'Tunde Bakare', email: 'tunde.bakare@demo.eduflow.africa', role: 'student', matric: 'CSC/21/0503', dept: 'Computer Science' },
    aisha: { id: uid(), name: 'Aisha Lawal', email: 'aisha.lawal@demo.eduflow.africa', role: 'student', matric: 'CSC/21/0611', dept: 'Computer Science' },
  };
  const topics: Record<string, string> = {
    chinedu: 'A Low-Bandwidth Learning Management System for Nigerian Universities',
    fatimah: 'Solar Power Efficiency in Rural Health Centres',
    samuel: 'Fintech Adoption Among Small Traders in Lagos',
    ngozi: 'Machine Learning for Early Detection of Cassava Disease',
    tunde: 'IoT-Based Smart Irrigation for Smallholder Farms',
  };

  const pdfJobs: { id: string; bytes: Uint8Array }[] = [];
  const makeSubmission = async (p: {
    ws: string;
    milestone: { id: string; title: string };
    sectionKey: string;
    student: keyof typeof users;
    version: number;
    status: string;
    createdDaysAgo: number;
    reviewedDaysAgo?: number;
    score?: number;
    feedback?: string;
    note?: string;
    paragraphs?: number;
    topic?: string;
  }) => {
    const u = users[p.student];
    const topic = p.topic ?? topics[p.student];
    const doc = await makePdf({
      topic,
      author: u.name,
      matric: u.matric,
      milestone: p.milestone.title,
      sectionKey: p.sectionKey,
      paragraphsPerSection: p.paragraphs ?? 3,
    });
    const id = uid();
    pdfJobs.push({ id, bytes: doc.bytes });
    const reviewer = p.status === 'submitted' ? null : users.amina.id;
    run(
      `INSERT INTO submissions (id, workspace_id, milestone_id, student_id, version, title, note, file_name, file_path, size_bytes, page_count, status, score, feedback, reviewed_by, review_started_at, reviewed_at, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id,
      p.ws,
      p.milestone.id,
      u.id,
      p.version,
      topic,
      p.note ?? '',
      `${u.name.split(' ')[0].toLowerCase()}_${p.milestone.title.split(':')[0].toLowerCase().replace(/\s+/g, '_')}_v${p.version}.pdf`,
      path.join('submissions', `${id}.pdf`),
      doc.bytes.length,
      doc.pageCount,
      p.status,
      p.score ?? null,
      p.feedback ?? '',
      reviewer,
      reviewer ? at(-(p.reviewedDaysAgo ?? p.createdDaysAgo - 0.5), 9) : null,
      p.reviewedDaysAgo !== undefined ? at(-p.reviewedDaysAgo, 15) : null,
      at(-p.createdDaysAgo, 11),
    );
    return { id, doc };
  };

  const ink = (submissionId: string, page: number, kind: 'ink' | 'highlight', points: [number, number][], color: string, width: number, daysAgo: number) =>
    run(
      'INSERT INTO annotations (id, submission_id, author_id, page, kind, data, created_at) VALUES (?,?,?,?,?,?,?)',
      uid(),
      submissionId,
      users.amina.id,
      page,
      kind,
      JSON.stringify({ points, color, width }),
      at(-daysAgo, 14),
    );
  const comment = (submissionId: string, author: string, body: string, daysAgo: number, pin?: { page: number; x: number; y: number }, parentId?: string, resolved = false) => {
    const id = uid();
    run(
      'INSERT INTO comments (id, submission_id, author_id, parent_id, page, x, y, body, resolved, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      id,
      submissionId,
      author,
      parentId ?? null,
      pin?.page ?? null,
      pin?.x ?? null,
      pin?.y ?? null,
      body,
      resolved ? 1 : 0,
      at(-daysAgo, 14),
    );
    return id;
  };
  const notifyU = (userId: string, type: string, title: string, body: string, link: string, daysAgo: number, read = false) =>
    run('INSERT INTO notifications (id, user_id, type, title, body, link, read, created_at) VALUES (?,?,?,?,?,?,?,?)', uid(), userId, type, title, body, link, read ? 1 : 0, at(-daysAgo, 12));

  /** Underline a line of text with a slightly wavy hand-drawn pen stroke. */
  const underline = (line: LineBox, unit: number): [number, number][] => {
    const pts: [number, number][] = [];
    const y = (line.y + 4) * unit;
    for (let x = line.x0 * unit; x <= line.x1 * unit; x += 18) pts.push([Math.round(x), Math.round(y + Math.sin(x / 40) * 1.6)]);
    return pts;
  };
  const highlight = (line: LineBox, unit: number): [number, number][] => [
    [Math.round(line.x0 * unit), Math.round((line.y - 4) * unit)],
    [Math.round(line.x1 * unit), Math.round((line.y - 4) * unit)],
  ];
  const circle = (cx: number, cy: number, rx: number, ry: number): [number, number][] =>
    Array.from({ length: 30 }, (_, i) => {
      const t = (i / 28) * Math.PI * 2 + 0.3;
      return [Math.round(cx + Math.cos(t) * rx), Math.round(cy + Math.sin(t) * ry)] as [number, number];
    });
  const tick = (x: number, y: number): [number, number][] => [
    [x, y],
    [x + 12, y + 14],
    [x + 40, y - 26],
  ];

  tx(() => {
    for (const u of Object.values(users)) {
      run(
        `INSERT INTO users (id, name, email, password_hash, role, institution, department, matric_no, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
        u.id,
        u.name,
        u.email,
        pw,
        u.role,
        INSTITUTION,
        u.dept,
        u.matric,
        at(-60),
      );
    }
  });

  // ---- Flow 1: a lecturer creates a class and invites students ----
  const classId = uid();
  const offsets = [-42, -3, 10, 38, 66, 88, 110];
  const ms = TEMPLATES.fyp.map((m, i) => ({ id: uid(), title: m.title, description: m.description, due: dateOnly(offsets[i]) }));
  const [proposal, ch1, ch2] = ms;

  // ---- Flow 2: a student creates a project and invites a lecturer to assess it ----
  const projectId = uid();
  const pms = TEMPLATES.paper.map((m, i) => ({ id: uid(), title: m.title, description: m.description, due: dateOnly([-10, 12, 30][i]) }));
  const tundeProjectId = uid();

  tx(() => {
    run(
      'INSERT INTO workspaces (id, name, description, kind, owner_id, invite_code, created_at) VALUES (?,?,?,?,?,?,?)',
      classId,
      'CSC 499: Final Year Projects 2026/27',
      'Supervision group for final year project students. Submit each chapter here; feedback comes back on the page, no printing needed.',
      'class',
      users.amina.id,
      newInviteCode(),
      at(-50),
    );
    ms.forEach((m, i) =>
      run('INSERT INTO milestones (id, workspace_id, title, description, due_date, position) VALUES (?,?,?,?,?,?)', m.id, classId, m.title, m.description, m.due, i),
    );
    const add = (ws: string, userId: string, role: string, daysAgo: number) =>
      run('INSERT INTO memberships (workspace_id, user_id, role, joined_at) VALUES (?,?,?,?)', ws, userId, role, at(-daysAgo));
    add(classId, users.amina.id, 'reviewer', 50);
    add(classId, users.kwame.id, 'reviewer', 49);
    for (const s of ['chinedu', 'fatimah', 'samuel', 'ngozi', 'tunde'] as const) add(classId, users[s].id, 'student', 48);
    run(
      "INSERT INTO invitations (id, workspace_id, email, invited_by, status, created_at) VALUES (?,?,?,?, 'pending', ?)",
      uid(),
      classId,
      users.aisha.email,
      users.amina.id,
      at(-2),
    );
    run(
      "INSERT INTO invitations (id, workspace_id, email, invited_by, status, created_at) VALUES (?,?,?,?, 'pending', ?)",
      uid(),
      classId,
      'zainab.musa@demo.eduflow.africa',
      users.amina.id,
      at(-2),
    );

    run(
      'INSERT INTO workspaces (id, name, description, kind, owner_id, invite_code, created_at) VALUES (?,?,?,?,?,?,?)',
      projectId,
      'Mobile Money Adoption: Research Paper',
      'My independent research paper for the departmental journal. Dr. Okon is assessing it.',
      'project',
      users.chinedu.id,
      newInviteCode(),
      at(-30),
    );
    pms.forEach((m, i) =>
      run('INSERT INTO milestones (id, workspace_id, title, description, due_date, position) VALUES (?,?,?,?,?,?)', m.id, projectId, m.title, m.description, m.due, i),
    );
    add(projectId, users.chinedu.id, 'student', 30);
    add(projectId, users.amina.id, 'reviewer', 29);

    run(
      'INSERT INTO workspaces (id, name, description, kind, owner_id, invite_code, created_at) VALUES (?,?,?,?,?,?,?)',
      tundeProjectId,
      'IoT Irrigation: Independent Study',
      'Looking for an assessor for my independent study on smart irrigation.',
      'project',
      users.tunde.id,
      newInviteCode(),
      at(-1),
    );
    TEMPLATES.paper.forEach((m, i) =>
      run('INSERT INTO milestones (id, workspace_id, title, description, due_date, position) VALUES (?,?,?,?,?,?)', uid(), tundeProjectId, m.title, m.description, dateOnly(7 + i * 14), i),
    );
    add(tundeProjectId, users.tunde.id, 'student', 1);
    run(
      "INSERT INTO invitations (id, workspace_id, email, invited_by, status, created_at) VALUES (?,?,?,?, 'pending', ?)",
      uid(),
      tundeProjectId,
      users.amina.email,
      users.tunde.id,
      at(-1, 16),
    );
  });

  // ---- Submissions ----
  const P = (x: { id: string; title: string }) => ({ id: x.id, title: x.title });

  await makeSubmission({ ws: classId, milestone: P(proposal), sectionKey: 'Proposal', student: 'chinedu', version: 1, status: 'approved', createdDaysAgo: 45, reviewedDaysAgo: 43, score: 72, feedback: 'Clear problem statement and a realistic scope. Approved. Proceed to Chapter 1.' });
  const c1v1 = await makeSubmission({
    ws: classId, milestone: P(ch1), sectionKey: 'Chapter 1', student: 'chinedu', version: 1, status: 'changes_requested', createdDaysAgo: 16, reviewedDaysAgo: 14, score: 58, paragraphs: 3,
    feedback: 'Good start. The background is strong, but the problem statement needs evidence and the objectives must be measurable. Please address the pinned comments and resubmit.',
  });
  const c1v2 = await makeSubmission({
    ws: classId, milestone: P(ch1), sectionKey: 'Chapter 1', student: 'chinedu', version: 2, status: 'submitted', createdDaysAgo: 1, paragraphs: 3,
    note: 'I added survey evidence to 1.2 and rewrote the objectives to be measurable. I kept 1.4 as is and replied to your comment there.',
  });

  await makeSubmission({ ws: classId, milestone: P(proposal), sectionKey: 'Proposal', student: 'fatimah', version: 1, status: 'approved', createdDaysAgo: 44, reviewedDaysAgo: 42, score: 81, feedback: 'Excellent proposal.' });
  await makeSubmission({ ws: classId, milestone: P(ch1), sectionKey: 'Chapter 1', student: 'fatimah', version: 1, status: 'approved', createdDaysAgo: 15, reviewedDaysAgo: 13, score: 76, feedback: 'Well structured. Approved.' });
  await makeSubmission({ ws: classId, milestone: P(ch2), sectionKey: 'Chapter 2', student: 'fatimah', version: 1, status: 'submitted', createdDaysAgo: 2, paragraphs: 3 });

  await makeSubmission({ ws: classId, milestone: P(proposal), sectionKey: 'Proposal', student: 'samuel', version: 1, status: 'approved', createdDaysAgo: 43, reviewedDaysAgo: 40, score: 68, feedback: 'Approved. Narrow the population in Chapter 1.' });
  await makeSubmission({ ws: classId, milestone: P(ch1), sectionKey: 'Chapter 1', student: 'samuel', version: 1, status: 'in_review', createdDaysAgo: 4, reviewedDaysAgo: undefined });

  await makeSubmission({ ws: classId, milestone: P(proposal), sectionKey: 'Proposal', student: 'ngozi', version: 1, status: 'changes_requested', createdDaysAgo: 44, reviewedDaysAgo: 41, score: 49, feedback: 'The objectives overlap. Merge 2 and 3, and cite the FAO dataset properly.' });
  await makeSubmission({ ws: classId, milestone: P(proposal), sectionKey: 'Proposal', student: 'ngozi', version: 2, status: 'approved', createdDaysAgo: 38, reviewedDaysAgo: 37, score: 74, feedback: 'Much better. Approved.' });
  await makeSubmission({ ws: classId, milestone: P(ch1), sectionKey: 'Chapter 1', student: 'ngozi', version: 1, status: 'submitted', createdDaysAgo: 5 });

  await makeSubmission({ ws: classId, milestone: P(proposal), sectionKey: 'Proposal', student: 'tunde', version: 1, status: 'submitted', createdDaysAgo: 3, note: 'Sorry this is late, I was waiting on data from the farm cooperative.' });

  await makeSubmission({
    ws: projectId, milestone: P(pms[0]), sectionKey: 'Outline', student: 'chinedu', version: 1, status: 'approved', createdDaysAgo: 20, reviewedDaysAgo: 19, score: 80,
    topic: 'Mobile Money Adoption Among Undergraduate Students', feedback: 'Solid outline. Go ahead with the first draft.',
  });

  for (const job of pdfJobs) fs.writeFileSync(path.join(subDir, `${job.id}.pdf`), job.bytes);

  // ---- Feedback on Chinedu's Chapter 1 v1: pen marks, highlights, pinned comments, a reply ----
  const u = c1v1.doc.unit;
  const p2 = c1v1.doc.pages[1];
  const p3 = c1v1.doc.pages[2] ?? p2;
  tx(() => {
    if (p2.length > 6) {
      ink(c1v1.id, 2, 'highlight', highlight(p2[2], u), '#facc1566', 22, 14);
      ink(c1v1.id, 2, 'highlight', highlight(p2[3], u), '#facc1566', 22, 14);
      ink(c1v1.id, 2, 'ink', underline(p2[6], u), '#dc2626', 2.6, 14);
      ink(c1v1.id, 2, 'ink', circle(780, (p2[6].y + 30) * u, 70, 34), '#dc2626', 2.6, 14);
    }
    ink(c1v1.id, 2, 'ink', tick(905, (p2[0]?.y ?? 120) * u), '#16a34a', 3, 14);
    if (p3.length > 4) ink(c1v1.id, 3, 'ink', underline(p3[4], u), '#dc2626', 2.6, 14);

    const k1 = comment(c1v1.id, users.amina.id, 'Who reported this? Cite the fieldwork or a source. Claims like this need evidence.', 14, { page: 2, x: 930, y: Math.round((p2[3]?.y ?? 200) * u) }, undefined, true);
    const k2 = comment(c1v1.id, users.amina.id, 'Objectives must be measurable. "Evaluate" how? State the metric (e.g. load time on 2G, completion rate).', 14, { page: 2, x: 880, y: Math.round(((p2[6]?.y ?? 300) + 30) * u) }, undefined, true);
    const k3 = comment(c1v1.id, users.amina.id, 'Is two states enough to justify the title "Nigerian Universities"? Either widen the scope or narrow the title.', 14, { page: 3, x: 900, y: Math.round((p3[4]?.y ?? 300) * u) });
    comment(c1v1.id, users.chinedu.id, 'I kept two states because of travel costs, but I have changed the title to "...in South-West Nigeria". Is that acceptable?', 2, undefined, k3);
    comment(c1v1.id, users.amina.id, 'Nicely written background. Keep this tone throughout.', 14, { page: 2, x: 960, y: Math.round((p2[0]?.y ?? 120) * u) - 10 }, undefined, true);
    void k1;
    void k2;

    // Notifications so the demo inboxes feel alive
    notifyU(users.amina.id, 'submission', 'Chinedu Eze submitted Chapter 1: Introduction (version 2)', `${c1v2.doc.pageCount} pages in CSC 499: Final Year Projects 2026/27`, `/s/${c1v2.id}`, 1);
    notifyU(users.amina.id, 'reply', 'Chinedu Eze replied to your comment', 'I kept two states because of travel costs...', `/s/${c1v1.id}`, 2);
    notifyU(users.amina.id, 'submission', 'Fatimah Bello submitted Chapter 2: Literature Review', 'CSC 499: Final Year Projects 2026/27', '/review', 2, true);
    notifyU(users.amina.id, 'invitation', 'Tunde Bakare invited you to IoT Irrigation: Independent Study', 'You have been asked to assess this project.', '/inbox', 1);
    notifyU(users.chinedu.id, 'feedback', 'Changes requested on Chapter 1: Introduction', 'Dr. Amina Okon returned your feedback in CSC 499: Final Year Projects 2026/27.', `/s/${c1v1.id}`, 14, true);
    notifyU(users.chinedu.id, 'feedback', 'Outline approved', 'Dr. Amina Okon returned your feedback in Mobile Money Adoption: Research Paper.', '/app', 19, true);
  });
}
