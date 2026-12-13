import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { LessonMaterial, WorksheetSubmission } from '../types/learning'
import { loadMaterialBlob, resolveMaterialAssetUrl } from './materialStorage'

/**
 * Standard PDF Type-1 Helvetica uses WinAnsi encoding.
 * Portuguese accents (á, é, í, ó, ú, ã, õ, â, ê, ô, ç, etc.) are supported natively;
 * non-WinAnsi symbols (emojis, ✓, ✗, curly arrows) are mapped cleanly so export never throws.
 */
function sanitizeForWinAnsi(input: string): string {
  return input
    .replace(/[✓✔]/g, '[OK]')
    .replace(/[✗✘✕]/g, '[X]')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/→/g, '->')
    .replace(/—|–/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '')
}

function wrapLines(text: string, maxChars: number): string[] {
  const result: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      result.push('')
      continue
    }
    let current = ''
    for (const word of words) {
      if (!current) {
        current = word
      } else if (`${current} ${word}`.length <= maxChars) {
        current = `${current} ${word}`
      } else {
        result.push(current)
        current = word
      }
    }
    if (current) result.push(current)
  }
  return result
}

async function fetchOriginalPdfBytes(material: LessonMaterial): Promise<ArrayBuffer | null> {
  if (material.storageType === 'bundled-asset' && material.assetPath) {
    const res = await fetch(resolveMaterialAssetUrl(material.assetPath))
    if (!res.ok) return null
    return res.arrayBuffer()
  }
  if (material.storageType === 'local-file') {
    const blob = await loadMaterialBlob(material.id)
    if (!blob) return null
    return blob.arrayBuffer()
  }
  return null
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return rgb(0.11, 0.31, 0.85)
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255
  return rgb(r, g, b)
}

export async function exportAnnotatedPdf(
  material: LessonMaterial,
  submission: WorksheetSubmission,
): Promise<boolean> {
  const originalBytes = await fetchOriginalPdfBytes(material)
  if (!originalBytes) return false

  const pdfDoc = await PDFDocument.load(originalBytes)
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const pages = pdfDoc.getPages()

  // 1) Draw freehand pen & highlighter strokes per page
  for (const stroke of submission.strokes) {
    const page = pages[stroke.page - 1]
    if (!page || stroke.points.length < 2) continue
    const { width, height } = page.getSize()
    const color = hexToRgb(stroke.color)
    const isHighlighter = stroke.kind === 'highlighter'
    const thickness = isHighlighter
      ? Math.max(8, stroke.width * 1.1)
      : Math.max(1.1, stroke.width * 0.72)
    const opacity = stroke.opacity ?? (isHighlighter ? 0.34 : 0.96)

    for (let i = 1; i < stroke.points.length; i += 1) {
      const prev = stroke.points[i - 1]
      const curr = stroke.points[i]
      page.drawLine({
        start: {
          x: (prev.xPercent / 100) * width,
          y: height - (prev.yPercent / 100) * height,
        },
        end: {
          x: (curr.xPercent / 100) * width,
          y: height - (curr.yPercent / 100) * height,
        },
        thickness,
        color,
        opacity,
      })
    }
  }

  // 2) Draw typed student answers & teacher correction notes per page
  for (const ann of submission.annotations) {
    const page = pages[ann.page - 1]
    if (!page) continue
    const { width, height } = page.getSize()
    const cleanText = sanitizeForWinAnsi(ann.text).trim()
    if (!cleanText) continue

    const size = Math.max(9, Math.min(18, (ann.fontSize ?? 13) * 0.85))
    const x = Math.max(12, Math.min(width - 60, (ann.xPercent / 100) * width))
    const y = Math.max(24, Math.min(height - 16, height - (ann.yPercent / 100) * height))

    const isTeacher = ann.author === 'teacher'
    const textColor = isTeacher
      ? rgb(0.75, 0.22, 0.14)
      : ann.correctionStatus === 'correct'
        ? rgb(0.08, 0.45, 0.32)
        : ann.correctionStatus === 'needs-review'
          ? rgb(0.75, 0.22, 0.14)
          : rgb(0.11, 0.31, 0.85)

    const prefix =
      ann.correctionStatus === 'correct'
        ? '[OK] '
        : ann.correctionStatus === 'needs-review'
          ? '[REVISAR] '
          : isTeacher
            ? 'Prof.: '
            : ''

    const lines = wrapLines(`${prefix}${cleanText}`, 52)
    const boxWidth = Math.min(
      width - x - 10,
      Math.max(...lines.map((l) => fontBold.widthOfTextAtSize(l, size))) + 10,
    )
    const boxHeight = lines.length * (size + 3) + 6

    page.drawRectangle({
      x: x - 4,
      y: y - boxHeight + size + 2,
      width: Math.max(28, boxWidth),
      height: boxHeight,
      color: isTeacher ? rgb(1, 0.94, 0.92) : rgb(0.96, 0.98, 1),
      opacity: 0.9,
      borderColor: textColor,
      borderWidth: 0.6,
    })

    lines.forEach((line, idx) => {
      page.drawText(line, {
        x,
        y: y - idx * (size + 3),
        size,
        font: isTeacher ? fontBold : fontRegular,
        color: textColor,
      })
    })

    if (ann.teacherNote?.trim()) {
      const noteText = sanitizeForWinAnsi(`Correcao Prof.: ${ann.teacherNote.trim()}`)
      const noteY = Math.max(12, y - lines.length * (size + 3) - 4)
      page.drawText(noteText.slice(0, 85), {
        x,
        y: noteY,
        size: Math.max(8, size - 2),
        font: fontBold,
        color: rgb(0.75, 0.22, 0.14),
      })
    }
  }

  // 3) Append summary page if student wrote in the notebook OR teacher added grade/feedback
  const hasNotebook = Boolean(submission.notebookText.trim())
  const hasGrading = Boolean(submission.teacherGrade?.trim() || submission.teacherFeedback?.trim())
  if (hasNotebook || hasGrading) {
    const summaryPage = pdfDoc.addPage([595.28, 841.89]) // A4
    let cursorY = 795

    summaryPage.drawText(sanitizeForWinAnsi('FluentHub - Professor Kicko'), {
      x: 45,
      y: cursorY,
      size: 16,
      font: fontBold,
      color: rgb(0.11, 0.13, 0.17),
    })
    cursorY -= 22

    summaryPage.drawText(
      sanitizeForWinAnsi(
        `Aluno: ${submission.studentName} | Material: ${submission.materialTitle}`,
      ).slice(0, 95),
      {
        x: 45,
        y: cursorY,
        size: 10,
        font: fontRegular,
        color: rgb(0.35, 0.38, 0.44),
      },
    )
    cursorY -= 28

    if (hasNotebook) {
      summaryPage.drawText('CADERNO DE RESPOSTAS DO ALUNO', {
        x: 45,
        y: cursorY,
        size: 11,
        font: fontBold,
        color: rgb(0.11, 0.31, 0.85),
      })
      cursorY -= 18

      for (const line of wrapLines(sanitizeForWinAnsi(submission.notebookText), 82)) {
        if (cursorY < 80) break
        summaryPage.drawText(line, {
          x: 45,
          y: cursorY,
          size: 10.5,
          font: fontRegular,
          color: rgb(0.12, 0.14, 0.18),
        })
        cursorY -= 15
      }
      cursorY -= 18
    }

    if (hasGrading) {
      summaryPage.drawText('CORRECAO & FEEDBACK DO PROFESSOR KICKO', {
        x: 45,
        y: cursorY,
        size: 11,
        font: fontBold,
        color: rgb(0.08, 0.45, 0.32),
      })
      cursorY -= 18

      if (submission.teacherGrade?.trim()) {
        summaryPage.drawText(
          sanitizeForWinAnsi(`Avaliacao / Nota: ${submission.teacherGrade.trim()}`),
          {
            x: 45,
            y: cursorY,
            size: 11.5,
            font: fontBold,
            color: rgb(0.08, 0.45, 0.32),
          },
        )
        cursorY -= 18
      }

      if (submission.teacherFeedback?.trim()) {
        for (const line of wrapLines(sanitizeForWinAnsi(submission.teacherFeedback), 82)) {
          if (cursorY < 50) break
          summaryPage.drawText(line, {
            x: 45,
            y: cursorY,
            size: 10.5,
            font: fontRegular,
            color: rgb(0.12, 0.14, 0.18),
          })
          cursorY -= 15
        }
      }
    }
  }

  const pdfBytes = await pdfDoc.save()
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const suffix = submission.status === 'corrigido' ? 'Corrigido' : 'Preenchido'
  const baseName = (material.fileName || material.title)
    .replace(/\.pdf$/i, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .slice(0, 60)

  const link = document.createElement('a')
  link.href = url
  link.download = `${baseName}_${suffix}.pdf`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
