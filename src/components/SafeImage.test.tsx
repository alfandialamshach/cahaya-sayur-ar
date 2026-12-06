import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import SafeImage from './SafeImage';

describe('SafeImage', () => {
  it('memuat foto dari host mana pun apa adanya (tanpa proxy /_next/image)', () => {
    render(<SafeImage src="https://cdn.tokosaya.example/foto-bayam.jpg" alt="Bayam" width={40} height={40} />);
    expect((screen.getByAltText('Bayam') as HTMLImageElement).getAttribute('src')).toBe(
      'https://cdn.tokosaya.example/foto-bayam.jpg',
    );
  });

  it('URL kosong langsung menampilkan kotak cadangan, bukan error', () => {
    render(<SafeImage src="" alt="Kosong" width={40} height={40} />);
    expect(screen.getByRole('img', { name: 'Kosong' }).tagName).toBe('DIV');
  });

  it('gambar yang gagal dimuat diganti kotak cadangan', () => {
    render(<SafeImage src="https://mati.example/x.jpg" alt="Mati" width={40} height={40} />);
    fireEvent.error(screen.getByAltText('Mati'));
    expect(screen.getByRole('img', { name: 'Mati' }).tagName).toBe('DIV');
  });
});
