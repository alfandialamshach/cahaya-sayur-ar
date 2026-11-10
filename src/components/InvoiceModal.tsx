'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Printer, X, Receipt, FileText, CheckCircle2 } from 'lucide-react';
import { terbilang } from '@/src/utils/terbilang';

export interface InvoiceItem {
  name: string;
  unit: string;
  price: number;
  quantity: number;
  note?: string;
}

export interface InvoiceData {
  orderId: string;
  date: string;
  fullName: string;
  whatsapp: string;
  address: string;
  subDistrict: string;
  city: string;
  deliveryTime: string;
  paymentMethod: string;
  items: InvoiceItem[];
  subtotal: number;
  discountAmount?: number;
  shippingZoneName: string;
  baseShippingFee: number;
  freeShippingSubsidy: number;
  netShippingFee: number;
  grandTotal: number;
  notes?: string;
}

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: InvoiceData | null;
}

export default function InvoiceModal({ isOpen, onClose, invoice }: InvoiceModalProps) {
  const [printLayout, setPrintLayout] = useState<'standard' | 'thermal'>('standard');

  if (!isOpen || !invoice) return null;

  const formatRupiah = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      
      {/* Print styles */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #print-root, #print-root * {
            visibility: visible !important;
          }
          #print-root {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${printLayout === 'thermal' ? '76mm' : '100%'} !important;
            margin: 0 !important;
            padding: ${printLayout === 'thermal' ? '2mm' : '10mm'} !important;
            background: white !important;
            color: black !important;
          }
        }
      `}</style>

      {/* Modal Container */}
      <div className={`bg-white rounded-3xl w-full shadow-2xl overflow-hidden border border-slate-200 my-auto animate-in fade-in zoom-in duration-200 ${
        printLayout === 'thermal' ? 'max-w-md' : 'max-w-2xl'
      }`}>
        
        {/* Action Header Bar (Hidden during print) */}
        <div className="print:hidden bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            {/* Format Switcher */}
            <div className="flex items-center bg-slate-800 p-1 rounded-xl border border-slate-700">
              <button
                type="button"
                onClick={() => setPrintLayout('standard')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  printLayout === 'standard'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Nota Standar (A4)</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintLayout('thermal')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  printLayout === 'thermal'
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Struk Thermal (POS)</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak {printLayout === 'thermal' ? 'Struk' : 'Nota'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              aria-label="Tutup modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRINTABLE ROOT WRAPPER */}
        <div id="print-root">
          {printLayout === 'standard' ? (
            /* ================= STANDARD A4 INVOICE ================= */
            <div className="p-6 sm:p-10 bg-white text-slate-900 space-y-6 text-xs leading-relaxed" id="printable-invoice">
              
              {/* Header Brand */}
              <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-emerald-700 pb-5 gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Image
                      src="/logo.png"
                      alt="Cahaya Sayur AR"
                      width={140}
                      height={45}
                      className="h-10 w-auto object-contain"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Sayuran Segar, Bumbu Dapur &amp; Kebutuhan Pokok Harian
                  </p>
                  <p className="text-[10px] text-slate-500">
                    Kalipetung, Klapagading, Kec. Wangon, Kab. Banyumas &bull; WA: 0813-2999-0699
                  </p>
                </div>

                <div className="text-right sm:text-right space-y-1 self-stretch sm:self-auto bg-emerald-50 p-3 rounded-2xl border border-emerald-100">
                  <div className="text-xs font-black text-emerald-800 uppercase tracking-wider">NOTA PEMBELIAN</div>
                  <div className="text-sm font-extrabold font-mono text-slate-900">{invoice.orderId}</div>
                  <div className="text-[10px] text-slate-500 font-medium">{invoice.date}</div>
                </div>
              </div>

              {/* Customer & Shipping Information Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Diterbitkan Untuk:</span>
                  <div className="font-extrabold text-sm text-slate-900">{invoice.fullName}</div>
                  <div className="text-slate-600 font-medium">WhatsApp: {invoice.whatsapp}</div>
                  <div className="text-slate-600 font-medium">
                    {invoice.address}, Kec. {invoice.subDistrict}, {invoice.city}
                  </div>
                </div>

                <div className="space-y-1 border-t sm:border-t-0 sm:border-l border-slate-200 pt-2 sm:pt-0 sm:pl-4">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">Detail Pengiriman &amp; Bayar:</span>
                  <div className="font-semibold text-slate-800">Wilayah: <strong>{invoice.shippingZoneName}</strong></div>
                  <div className="font-semibold text-slate-800">Waktu Kirim: <strong>{invoice.deliveryTime}</strong></div>
                  <div className="font-semibold text-slate-800">Metode Bayar: <strong className="uppercase">{invoice.paymentMethod}</strong></div>
                  {invoice.notes && <div className="text-slate-500 italic">Catatan Pembeli: &quot;{invoice.notes}&quot;</div>}
                </div>
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-emerald-900 text-white text-[11px] font-bold">
                      <th className="py-2.5 px-3 text-left rounded-l-xl">No</th>
                      <th className="py-2.5 px-3 text-left">Nama Produk &amp; Permintaan</th>
                      <th className="py-2.5 px-3 text-center">Satuan</th>
                      <th className="py-2.5 px-3 text-center">Qty</th>
                      <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                      <th className="py-2.5 px-3 text-right rounded-r-xl">Total Harga</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoice.items.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-semibold text-slate-500 text-center">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{item.name}</div>
                          {item.note && (
                            <div className="text-[11px] text-emerald-700 italic font-medium">
                              &bull; Catatan: {item.note}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-600 text-center">{item.unit}</td>
                        <td className="py-2.5 px-3 font-extrabold text-emerald-700 text-center">{item.quantity}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-700 text-right">{formatRupiah(item.price)}</td>
                        <td className="py-2.5 px-3 font-extrabold text-slate-900 text-right">{formatRupiah(item.price * item.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary & Terbilang */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 border-t border-slate-200 pt-4">
                
                <div className="sm:col-span-7 space-y-2 bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-100">
                  <div className="text-[10px] font-extrabold uppercase text-emerald-800 tracking-wider">Terbilang:</div>
                  <div className="font-extrabold text-slate-900 italic text-xs leading-relaxed">
                    &quot;{terbilang(invoice.grandTotal)}&quot;
                  </div>
                </div>

                <div className="sm:col-span-5 space-y-1.5 text-xs text-slate-600">
                  <div className="flex justify-between">
                    <span>Subtotal Produk:</span>
                    <span className="font-bold text-slate-900">{formatRupiah(invoice.subtotal)}</span>
                  </div>

                  {invoice.discountAmount && invoice.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Diskon Promo:</span>
                      <span>-{formatRupiah(invoice.discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span>Tarif Ongkir Wilayah:</span>
                    <span className="font-semibold text-slate-800">{formatRupiah(invoice.baseShippingFee)}</span>
                  </div>

                  {invoice.freeShippingSubsidy > 0 && (
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Subsidi Gratis Ongkir:</span>
                      <span>-{formatRupiah(invoice.freeShippingSubsidy)}</span>
                    </div>
                  )}

                  <div className="flex justify-between border-t border-slate-200 pt-2 font-black text-sm text-slate-900">
                    <span>Total Bayar:</span>
                    <span className="text-emerald-700 text-base">{formatRupiah(invoice.grandTotal)}</span>
                  </div>
                </div>

              </div>

              {/* Footer Stamps & Signature */}
              <div className="pt-6 border-t border-slate-200 flex justify-between items-end text-[11px] text-slate-500">
                <div className="space-y-1">
                  <p className="font-bold text-emerald-800">Cahaya Sayur AR Wangon</p>
                  <p className="text-[10px]">Terima kasih telah berbelanja sayuran segar!</p>
                  <p className="text-[10px]">Garansi 100% Segar Sampai Rumah.</p>
                </div>

                <div className="text-center space-y-8 pr-4">
                  <p className="font-bold text-slate-700">Hormat Kami,</p>
                  <div className="border-b border-slate-400 w-32 mx-auto" />
                  <p className="text-[10px] font-semibold text-slate-600">Cahaya Sayur AR</p>
                </div>
              </div>

            </div>
          ) : (
            /* ================= THERMAL RECEIPT 58/80MM ================= */
            <div className="p-6 bg-amber-50/30 text-slate-900 font-mono text-[11px] leading-relaxed max-w-sm mx-auto" id="printable-thermal">
              {/* Thermal Header */}
              <div className="text-center pb-3 border-b border-dashed border-slate-400">
                <h2 className="text-base font-black tracking-tight uppercase">CAHAYA SAYUR AR</h2>
                <p className="text-[10px] text-slate-600">Kalipetung, Klapagading, Wangon</p>
                <p className="text-[10px] text-slate-600">Banyumas &bull; WA: 0813-2999-0699</p>
                <div className="text-[10px] mt-1 font-bold text-slate-800">================================</div>
                <div className="flex justify-between text-[10px] font-bold mt-1">
                  <span>STRUK PACKING &amp; KASIR</span>
                  <span>{invoice.orderId}</span>
                </div>
              </div>

              {/* Meta Info */}
              <div className="py-2.5 border-b border-dashed border-slate-400 space-y-1 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-slate-500">Waktu:</span>
                  <span>{invoice.date}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pelanggan:</span>
                  <span className="font-bold">{invoice.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">WhatsApp:</span>
                  <span>{invoice.whatsapp}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Kirim Ke:</span>
                  <span className="text-right max-w-[180px] truncate">{invoice.address}, {invoice.subDistrict}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Jadwal Kirim:</span>
                  <span className="font-bold text-emerald-800">{invoice.deliveryTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pembayaran:</span>
                  <span className="font-bold uppercase">{invoice.paymentMethod}</span>
                </div>
                {invoice.notes && (
                  <div className="pt-1 text-slate-700 italic border-t border-dotted border-slate-300">
                    Catatan: {invoice.notes}
                  </div>
                )}
              </div>

              {/* Itemized List */}
              <div className="py-2.5 border-b border-dashed border-slate-400 space-y-2">
                <div className="flex justify-between text-[10px] font-bold uppercase text-slate-500 pb-1 border-b border-dotted border-slate-300">
                  <span>ITEM / PRODUK</span>
                  <span>TOTAL</span>
                </div>
                {invoice.items.map((item, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <div className="flex justify-between font-bold">
                      <span>{item.name}</span>
                      <span>{formatRupiah(item.price * item.quantity)}</span>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-600">
                      <span>
                        {item.quantity} {item.unit} &times; {formatRupiah(item.price)}
                      </span>
                    </div>
                    {item.note && (
                      <div className="text-[10px] text-emerald-800 bg-emerald-50 px-1 py-0.5 rounded font-sans italic">
                        &#x25B8; Catatan: {item.note}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="py-2.5 border-b border-dashed border-slate-400 space-y-1 text-[11px]">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span>{formatRupiah(invoice.subtotal)}</span>
                </div>
                {invoice.discountAmount && invoice.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Diskon Promo:</span>
                    <span>-{formatRupiah(invoice.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Ongkos Kirim ({invoice.shippingZoneName}):</span>
                  <span>{formatRupiah(invoice.baseShippingFee)}</span>
                </div>
                {invoice.freeShippingSubsidy > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Subsidi Ongkir:</span>
                    <span>-{formatRupiah(invoice.freeShippingSubsidy)}</span>
                  </div>
                )}
                <div className="text-[10px] font-bold text-slate-800">--------------------------------</div>
                <div className="flex justify-between text-sm font-black pt-0.5">
                  <span>TOTAL:</span>
                  <span>{formatRupiah(invoice.grandTotal)}</span>
                </div>
              </div>

              {/* Terbilang & Footer */}
              <div className="pt-3 text-center space-y-1.5 text-[10px] text-slate-600">
                <p className="italic font-sans text-slate-700">&quot;{terbilang(invoice.grandTotal)}&quot;</p>
                <div className="text-[10px] font-bold text-slate-800">================================</div>
                <div className="flex items-center justify-center gap-1 font-bold text-slate-800 pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Garansi Segar 100% Wangon</span>
                </div>
                <p className="text-[9px]">Barang layu/rusak? Komplain foto ke WA CS 0813-2999-0699 dalam 12 jam.</p>
                <p className="text-[9px] pt-1">*** Terima Kasih &bull; Berkah Selalu ***</p>
              </div>
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
