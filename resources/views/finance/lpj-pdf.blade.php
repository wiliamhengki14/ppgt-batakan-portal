<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $reportTitle }}</title>
    <style>
        @page {
            margin: 18mm 16mm 18mm 16mm;
        }

        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 10px;
            color: #1e293b;
            line-height: 1.45;
        }

        .letterhead {
            width: 100%;
            border-bottom: 3px solid #0f172a;
            padding-bottom: 10px;
            margin-bottom: 4px;
        }

        .letterhead-inner {
            border-bottom: 1px solid #334155;
            padding-bottom: 8px;
            margin-bottom: 14px;
        }

        .letterhead table {
            width: 100%;
            border-collapse: collapse;
        }

        .logo-cell {
            width: 68px;
            vertical-align: middle;
        }

        .logo-cell img {
            width: 58px;
            height: 58px;
            object-fit: contain;
        }

        .header-text {
            text-align: center;
            vertical-align: middle;
        }

        .org-parent {
            font-size: 10px;
            font-weight: bold;
            letter-spacing: 0.6px;
            color: #334155;
            text-transform: uppercase;
        }

        .org-name {
            font-size: 14px;
            font-weight: bold;
            color: #0f172a;
            margin: 2px 0;
            text-transform: uppercase;
        }

        .org-sub {
            font-size: 9.5px;
            color: #475569;
        }

        .doc-title-block {
            text-align: center;
            margin-bottom: 14px;
        }

        .doc-title {
            font-size: 12px;
            font-weight: bold;
            text-transform: uppercase;
            text-decoration: underline;
            color: #0f172a;
        }

        .doc-meta {
            font-size: 9.5px;
            color: #475569;
            margin-top: 3px;
        }

        .summary-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }

        .summary-table td {
            border: 1px solid #cbd5e1;
            padding: 7px 9px;
            width: 25%;
            background-color: #f8fafc;
        }

        .summary-label {
            font-size: 8.5px;
            text-transform: uppercase;
            color: #64748b;
            font-weight: bold;
            display: block;
            margin-bottom: 3px;
        }

        .summary-value {
            font-size: 11px;
            font-weight: bold;
            color: #0f172a;
        }

        .income-text {
            color: #047857;
        }

        .expense-text {
            color: #be123c;
        }

        .section-heading {
            font-size: 10.5px;
            font-weight: bold;
            color: #0f172a;
            margin: 10px 0 6px 0;
            text-transform: uppercase;
        }

        .ledger-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }

        .ledger-table th {
            background-color: #1e293b;
            color: #ffffff;
            font-size: 9px;
            font-weight: bold;
            text-align: left;
            padding: 6px 7px;
            border: 1px solid #1e293b;
        }

        .ledger-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 7px;
            font-size: 9px;
            vertical-align: top;
        }

        .ledger-table tr:nth-child(even) td {
            background-color: #f8fafc;
        }

        .text-right {
            text-align: right;
        }

        .text-center {
            text-align: center;
        }

        .totals-row td {
            background-color: #e2e8f0 !important;
            font-weight: bold;
            color: #0f172a;
        }

        .closing-note {
            font-size: 9.5px;
            margin-bottom: 18px;
            text-align: justify;
        }

        .signatures-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            page-break-inside: avoid;
        }

        .signatures-table td {
            width: 33.33%;
            text-align: center;
            vertical-align: top;
            padding: 4px 8px;
            font-size: 9.5px;
        }

        .sig-space {
            height: 54px;
        }

        .sig-name {
            font-weight: bold;
            text-decoration: underline;
            color: #0f172a;
        }

        .sig-role {
            font-size: 8.5px;
            color: #475569;
        }
    </style>
</head>
<body>
    <div class="letterhead">
        <div class="letterhead-inner">
            <table>
                <tr>
                    <td class="logo-cell">
                        @if($logoDataUri)
                            <img src="{{ $logoDataUri }}" alt="Logo PPGT">
                        @endif
                    </td>
                    <td class="header-text">
                        <div class="org-parent">Gereja Toraja • Klasis Walenrang Timur</div>
                        <div class="org-name">Persekutuan Pemuda Gereja Toraja (PPGT) Jemaat Batakan</div>
                        <div class="org-sub">Sekretariat: Gedung Gereja Toraja Jemaat Batakan • Portal Manajemen Organisasi</div>
                    </td>
                    <td class="logo-cell"></td>
                </tr>
            </table>
        </div>
    </div>

    <div class="doc-title-block">
        <div class="doc-title">{{ $reportTitle }}</div>
        <div class="doc-meta">
            Nomor: <strong>{{ $reportNumber }}</strong> &nbsp;|&nbsp;
            Periode: <strong>{{ $periodLabel }}</strong>
            @if($periodRangeText)
                ({{ $periodRangeText }})
            @endif
        </div>
    </div>

    <table class="summary-table">
        <tr>
            <td>
                <span class="summary-label">Saldo Awal Periode</span>
                <span class="summary-value">Rp {{ number_format($openingBalance, 0, ',', '.') }}</span>
            </td>
            <td>
                <span class="summary-label">Total Pemasukan</span>
                <span class="summary-value income-text">+Rp {{ number_format($periodIncome, 0, ',', '.') }}</span>
            </td>
            <td>
                <span class="summary-label">Total Pengeluaran</span>
                <span class="summary-value expense-text">-Rp {{ number_format($periodExpense, 0, ',', '.') }}</span>
            </td>
            <td>
                <span class="summary-label">Saldo Kas Akhir</span>
                <span class="summary-value">Rp {{ number_format($endingBalance, 0, ',', '.') }}</span>
            </td>
        </tr>
    </table>

    <div class="section-heading">Rincian Arus Kas Periode</div>
    <table class="ledger-table">
        <thead>
            <tr>
                <th style="width: 26px;" class="text-center">No</th>
                <th style="width: 72px;">Tanggal</th>
                <th style="width: 110px;">Kategori</th>
                <th>Keterangan Transaksi</th>
                <th style="width: 92px;" class="text-right">Pemasukan</th>
                <th style="width: 92px;" class="text-right">Pengeluaran</th>
            </tr>
        </thead>
        <tbody>
            @forelse($transactions as $index => $item)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td>{{ $item->transaction_date?->format('d/m/Y') ?? '-' }}</td>
                    <td>{{ $item->category }}</td>
                    <td>{{ $item->description ?: '-' }}</td>
                    <td class="text-right income-text">
                        @if($item->type === 'income')
                            Rp {{ number_format((float) $item->amount, 0, ',', '.') }}
                        @else
                            -
                        @endif
                    </td>
                    <td class="text-right expense-text">
                        @if($item->type === 'expense')
                            Rp {{ number_format((float) $item->amount, 0, ',', '.') }}
                        @else
                            -
                        @endif
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="6" class="text-center" style="padding: 14px; color: #64748b;">
                        Tidak ada catatan transaksi pada periode yang dipilih.
                    </td>
                </tr>
            @endforelse
            <tr class="totals-row">
                <td colspan="4" class="text-right">TOTAL PERIODE</td>
                <td class="text-right income-text">Rp {{ number_format($periodIncome, 0, ',', '.') }}</td>
                <td class="text-right expense-text">Rp {{ number_format($periodExpense, 0, ',', '.') }}</td>
            </tr>
            <tr class="totals-row">
                <td colspan="4" class="text-right">SALDO KAS AKHIR</td>
                <td colspan="2" class="text-right">Rp {{ number_format($endingBalance, 0, ',', '.') }}</td>
            </tr>
        </tbody>
    </table>

    <div class="closing-note">
        Demikian Laporan Pertanggungjawaban (LPJ) Keuangan PPGT Jemaat Batakan ini disusun dengan sebenar-benarnya berdasarkan bukti transaksi dan catatan kas organisasi untuk diperiksa serta disahkan bersama Majelis Gereja.
    </div>

    <table class="signatures-table">
        <tr>
            <td>
                <div>Mengetahui,</div>
                <div>Ketua PPGT Jemaat Batakan</div>
                <div class="sig-space"></div>
                <div class="sig-name">{{ $ketuaName }}</div>
                <div class="sig-role">Pengurus Inti PPGT</div>
            </td>
            <td>
                <div>Batakan, {{ $printedAt }}</div>
                <div>Bendahara PPGT Jemaat Batakan</div>
                <div class="sig-space"></div>
                <div class="sig-name">{{ $bendaharaName }}</div>
                <div class="sig-role">Pengelola Kas PPGT</div>
            </td>
            <td>
                <div>Diperiksa &amp; Disahkan,</div>
                <div>Majelis Gereja (BPMG)</div>
                <div class="sig-space"></div>
                <div class="sig-name">{{ $majelisName }}</div>
                <div class="sig-role">Jemaat Batakan</div>
            </td>
        </tr>
    </table>
</body>
</html>
