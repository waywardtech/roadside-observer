import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { RoadsideEntry } from '../types';

const escapeText = (value: string) =>
  (value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const exportEntryPdf = async (entry: RoadsideEntry) => {
  const html = `
    <html>
      <body style="font-family: Arial, sans-serif; padding: 24px;">
        <h1>Roadside Observer Entry</h1>
        <p><strong>Plate:</strong> ${escapeText(entry.plate)}</p>
        <p><strong>Sticker:</strong> ${escapeText(entry.sticker)}</p>
        <p><strong>Subjects:</strong> ${escapeText(entry.subjects.join(', '))}</p>
        <p><strong>Meaning:</strong> ${escapeText(entry.meaning)}</p>
        <p><strong>History:</strong> ${escapeText(entry.history)}</p>
        <p><strong>Notes:</strong> ${escapeText(entry.note)}</p>
      </body>
    </html>
  `;

  const file = await Print.printToFileAsync({ html });
  const available = await Sharing.isAvailableAsync();
  if (available) {
    await Sharing.shareAsync(file.uri);
  }
  return file.uri;
};
