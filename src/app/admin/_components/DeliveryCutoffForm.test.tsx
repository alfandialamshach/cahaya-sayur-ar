import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DeliveryCutoffForm from './DeliveryCutoffForm';
import { useStoreSettings } from '@/src/store/settingsStore';

afterEach(cleanup);

describe('DeliveryCutoffForm', () => {
  it('menyimpan hanya slot yang jamnya diisi', async () => {
    const save = vi.fn().mockResolvedValue(true);
    useStoreSettings.setState({ deliveryCutoffs: {}, setDeliveryCutoffs: save });
    render(<DeliveryCutoffForm />);

    fireEvent.change(screen.getByLabelText('Batas jam Subuh (05:30 - 07:00)'), { target: { value: '21:00' } });
    fireEvent.change(screen.getByLabelText('Batas hari Subuh (05:30 - 07:00)'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Batas hari Pagi (08:30 - 10:30)'), { target: { value: '1' } });
    fireEvent.click(screen.getByText('Simpan Batas Jam'));

    expect(save).toHaveBeenCalledWith({ subuh: { time: '21:00', daysBefore: 1 } });
  });

  it('muat ulang dengan nilai sama tidak menghapus isian', () => {
    useStoreSettings.setState({ deliveryCutoffs: {} });
    render(<DeliveryCutoffForm />);
    const input = screen.getByLabelText<HTMLInputElement>('Batas jam Sore (15:30 - 17:00)');
    fireEvent.change(input, { target: { value: '12:00' } });

    act(() => useStoreSettings.setState({ deliveryCutoffs: {} }));

    expect(input.value).toBe('12:00');
  });
});
