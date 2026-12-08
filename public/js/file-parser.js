import * as pdfjs from '/vendor/pdf.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.mjs';

const MAX_TEXT_CHARS = 180_000;

export async function parseFile(file) {
  const extension = file.name.split('.').pop()?.toLowerCase() || '';
  if (extension === 'pdf') return parsePdf(file);
  if (extension === 'docx') return parseDocx(file);
  if (extension === 'txt' || extension === 'md') return parseText(file);
  throw new Error(`暂不支持的文件类型：${file.name}`);
}

async function parsePdf(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data: bytes.slice(0), useSystemFonts: true }).promise;
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map(item => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) pages.push(`[page ${pageNumber}]\n${text}`);
  }

  const text = pages.join('\n\n').slice(0, MAX_TEXT_CHARS);
  if (!text) {
    throw new Error(`${file.name} 没有提取到文字，可能是扫描版 PDF；MVP 暂未启用 OCR。`);
  }
  return { name: file.name, size: file.size, type: file.type || 'application/pdf', text };
}

async function parseDocx(file) {
  if (!window.mammoth) throw new Error('Word 解析库未加载。');
  const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  const text = result.value.trim();
  if (!text) throw new Error(`${file.name} 没有提取到文字。`);
  return { name: file.name, size: file.size, type: file.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', text: text.slice(0, MAX_TEXT_CHARS) };
}

async function parseText(file) {
  const buffer = await file.arrayBuffer();
  const text = new TextDecoder('utf-8').decode(buffer).trim();
  if (!text) throw new Error(`${file.name} 是空文件。`);
  return { name: file.name, size: file.size, type: file.type || 'text/plain', text: text.slice(0, MAX_TEXT_CHARS) };
}
