<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Throwable;

class DevotionalAiDraftService
{
    /**
     * Membuat draf renungan harian PPGT menggunakan Gemini API dengan fallback lokal yang aman.
     *
     * @return array{
     *     title: string,
     *     bible_verse: string,
     *     content: string,
     *     source: 'gemini'|'fallback'
     * }
     */
    public function generateDraft(?string $topic = null, ?string $bibleVerse = null): array
    {
        $cleanTopic = trim((string) $topic);
        $cleanVerse = trim((string) $bibleVerse);
        $apiKey = trim((string) config('services.gemini.key', ''));

        if ($apiKey !== '') {
            $configuredModel = trim((string) config('services.gemini.model', 'gemini-3.5-flash-lite')) ?: 'gemini-3.5-flash-lite';
            $candidateModels = array_values(array_unique([
                $configuredModel,
                'gemini-3.5-flash-lite',
                'gemini-flash-latest',
            ]));

            foreach ($candidateModels as $model) {
                try {
                    $draft = $this->requestGeminiDraft($apiKey, $model, $cleanTopic, $cleanVerse);
                    if ($draft !== null) {
                        return $draft;
                    }
                } catch (Throwable) {
                    // Coba kandidat model berikutnya atau fallback ke template lokal (PRD Edge Case #5).
                }
            }
        }

        return $this->buildFallbackDraft($cleanTopic, $cleanVerse);
    }

    /**
     * Memanggil endpoint Google Gemini generateContent dengan batas waktu 10 detik.
     *
     * @return array{
     *     title: string,
     *     bible_verse: string,
     *     content: string,
     *     source: 'gemini'
     * }|null
     */
    private function requestGeminiDraft(string $apiKey, string $model, string $topic, string $bibleVerse): ?array
    {
        $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";

        $promptLines = [
            'Susun satu draf renungan harian Kristen untuk pemuda Persekutuan Pemuda Gereja Toraja (PPGT) Jemaat Batakan dalam Bahasa Indonesia yang hangat, biblika, dan membumi.',
            $topic !== ''
                ? "Tema / judul utama yang diminta pengguna: \"{$topic}\". Pastikan judul dan seluruh pembahasan renungan berfokus langsung pada tema ini."
                : 'Tema: keteguhan iman, kesetiaan melayani, dan pengharapan pemuda Kristen baik di kampung halaman maupun di perantauan.',
            $bibleVerse !== ''
                ? "Gunakan ayat bacaan utama: {$bibleVerse}. Kutip makna ayat tersebut secara akurat dan hubungkan secara alami dengan tema."
                : 'Pilih satu ayat Alkitab Terjemahan Baru (TB) yang paling relevan dengan tema dan cantumkan referensi lengkapnya.',
            'Kembalikan HANYA JSON valid dengan kunci exact: "title" (judul renungan yang mencerminkan tema), "bible_verse" (contoh: "1 Korintus 3:11 (TB)"), dan "content" (isi renungan 3-4 paragraf lengkap dengan penjelasan firman, refleksi aplikasi untuk pemuda, dan doa penutup singkat).',
            'PENTING: Tulis seluruh nilai JSON sebagai teks biasa (plain text) saja. JANGAN gunakan tag HTML seperti <i>, <b>, <em>, <br>, atau format Markdown seperti **, *, dan #.',
        ];

        $response = Http::timeout(10)
            ->acceptJson()
            ->post($endpoint, [
                'contents' => [
                    [
                        'parts' => [
                            ['text' => implode("\n", $promptLines)],
                        ],
                    ],
                ],
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                ],
            ]);

        if (! $response->successful()) {
            return null;
        }

        $rawText = (string) data_get($response->json(), 'candidates.0.content.parts.0.text', '');
        if (trim($rawText) === '') {
            return null;
        }

        $cleanedJson = preg_replace('/^```json\s*|\s*```$/i', '', trim($rawText));
        $decoded = json_decode((string) $cleanedJson, true);

        if (! is_array($decoded)) {
            return null;
        }

        $title = $this->sanitizePlainText((string) ($decoded['title'] ?? ''));
        $verse = $this->sanitizePlainText((string) ($decoded['bible_verse'] ?? ''));
        $content = $this->sanitizePlainText((string) ($decoded['content'] ?? ''));

        if ($title === '' || $verse === '' || $content === '') {
            return null;
        }

        return [
            'title' => $title,
            'bible_verse' => $verse,
            'content' => $content,
            'source' => 'gemini',
        ];
    }

    /**
     * Membersihkan tag HTML atau simbol Markdown yang tidak perlu agar menjadi teks biasa yang rapi.
     */
    public function sanitizePlainText(string $text): string
    {
        $normalized = preg_replace('/<br\s*\/?>/i', "\n", $text) ?? $text;
        $normalized = preg_replace('/<\/p>\s*<p[^>]*>/i', "\n\n", $normalized) ?? $normalized;
        $stripped = strip_tags($normalized);
        $decoded = html_entity_decode($stripped, ENT_QUOTES | ENT_HTML5, 'UTF-8');

        // Hapus simbol penekanan Markdown (*, **, __, _) dan heading # tanpa merusak tanda baca normal.
        $cleaned = preg_replace('/\*\*(.+?)\*\*/s', '$1', $decoded) ?? $decoded;
        $cleaned = preg_replace('/__(.+?)__/s', '$1', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/(?<!\w)\*(.+?)\*(?!\w)/s', '$1', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/^\s{0,3}#{1,6}\s+/m', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace("/\n{3,}/", "\n\n", $cleaned) ?? $cleaned;

        return trim($cleaned);
    }

    /**
     * Draf terstruktur lokal saat API key belum diatur atau layanan AI tidak terjangkau.
     *
     * @return array{
     *     title: string,
     *     bible_verse: string,
     *     content: string,
     *     source: 'fallback'
     * }
     */
    private function buildFallbackDraft(string $topic, string $bibleVerse): array
    {
        $presets = [
            [
                'title' => 'Bertumbuh di Atas Dasar yang Teguh',
                'bible_verse' => '1 Korintus 3:11 (TB)',
                'verse_quote' => 'Karena tidak ada seorang pun yang dapat meletakkan dasar lain dari pada dasar yang telah diletakkan, yaitu Yesus Kristus.',
                'reflection' => 'Sebagai pemuda PPGT Jemaat Batakan—baik yang sedang melayani langsung di jemaat maupun yang sedang berjuang di perantauan untuk studi dan pekerjaan—banyak tuntutan dunia yang sering menggoyahkan prioritas kita. Firman Tuhan mengingatkan bahwa seluruh rencana, prestasi, dan pelayanan kita hanya akan bertahan ketika dibangun di atas Kristus sebagai fondasi utama.',
            ],
            [
                'title' => 'Menjadi Teladan di Masa Muda',
                'bible_verse' => '1 Timotius 4:12 (TB)',
                'verse_quote' => 'Jangan seorang pun menganggap engkau rendah karena engkau muda. Jadilah teladan bagi orang-orang percaya, dalam perkataanmu, dalam tingkah lakumu, dalam kasihmu, dalam kesetiaanmu dan dalam kesucianmu.',
                'reflection' => 'Usia muda bukanlah masa menunggu, melainkan masa berkarya dan memberi teladan nyata. Melalui tutur kata yang membangun, sikap saling mengasihi di persekutuan, serta tanggung jawab dalam pelayanan mingguan, pemuda Kristen memancarkan terang Kristus di tengah gereja dan masyarakat.',
            ],
            [
                'title' => 'Firman Tuhan Sebagai Pelita Langkah',
                'bible_verse' => 'Mazmur 119:105 (TB)',
                'verse_quote' => 'Firman-Mu itu pelita bagi kakiku dan terang bagi jalanku.',
                'reflection' => 'Dalam menghadapi kebimbangan pilihan masa depan, tugas kuliah, atau tantangan pekerjaan, kita tidak berjalan dalam kegelapan. Saat kita menyediakan waktu hening setiap hari untuk membaca dan merenungkan firman Tuhan, Roh Kudus menuntun langkah kita mengambil keputusan yang bijaksana dan berkenan kepada-Nya.',
            ],
            [
                'title' => 'Damai Sejahtera di Tengah Kekhawatiran',
                'bible_verse' => 'Filipi 4:6-7 (TB)',
                'verse_quote' => 'Janganlah hendaknya kamu kuatir tentang apa pun juga, tetapi nyatakanlah dalam segala hal keinginanmu kepada Allah dalam doa dan permohonan dengan ucapan syukur.',
                'reflection' => 'Tekanan studi, beban keluarga, dan kerinduan akan kampung halaman kerap menghadirkan rasa cemas. Paulus mengajak kita membawa setiap kekhawatiran itu dalam doa yang penuh syukur, karena damai sejahtera Allah sanggup memelihara hati dan pikiran kita melampaui segala akal.',
            ],
        ];

        $selected = $presets[array_rand($presets)];
        $finalVerse = $bibleVerse !== '' ? $bibleVerse : $selected['bible_verse'];
        $finalTitle = $topic !== ''
            ? ucfirst($topic)
            : $selected['title'];

        $introLine = $topic !== ''
            ? "Renungan kali ini mengajak kita merenungkan tema \"{$topic}\" dalam terang {$finalVerse}."
            : "“{$selected['verse_quote']}” ({$finalVerse})";

        $bodyParagraph = $topic !== ''
            ? "Di tengah kesibukan pemuda PPGT Jemaat Batakan—baik yang menetap di wilayah jemaat maupun yang sedang berada di tanah rantau—firman Tuhan dalam {$finalVerse} memanggil kita untuk menghidupi {$topic} secara nyata dalam perkataan, pelayanan, dan persekutuan sehari-hari."
            : $selected['reflection'];

        $content = implode("\n\n", [
            $introLine,
            $bodyParagraph,
            'Aplikasi & Doa: Mari melangkah hari ini dengan hati yang berserah dan siap dipakai Tuhan. Tuhan Yesus memberkati setiap langkah studi, pekerjaan, dan pelayanan kita bersama di PPGT Jemaat Batakan. Amin.',
        ]);

        return [
            'title' => $finalTitle,
            'bible_verse' => $finalVerse,
            'content' => $content,
            'source' => 'fallback',
        ];
    }
}
