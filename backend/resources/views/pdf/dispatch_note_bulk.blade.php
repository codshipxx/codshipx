<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    @page { margin: 3mm 4mm 3mm 4mm; }
    body {
      margin: 0;
      font-family: DejaVu Sans, Arial, sans-serif;
      color: #222;
      font-size: 8.5px;
    }

    .page {
      border: 1px solid #3f3f3f;
      background: #efefef;
      padding: 4px 6px;
      box-sizing: border-box;
      page-break-after: always;
    }
    .page:last-child { page-break-after: auto; }

    .title-row {
      position: relative;
      text-align: center;
      margin-bottom: 3px;
      border-bottom: 1px solid #c9c9c9;
      padding-bottom: 3px;
    }
    .title {
      font-weight: 700;
      font-size: 19px;
      letter-spacing: 0.2px;
      margin: 0;
      line-height: 1;
    }
    .logo {
      position: absolute;
      right: 0;
      top: -1px;
      max-height: 15px;
      max-width: 80px;
    }
    .logo-fallback {
      position: absolute;
      right: 0;
      top: -1px;
      font-size: 12px;
      font-weight: 800;
      color: #c81d25;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }

    .meta th,
    .meta td,
    .fromto th,
    .fromto td,
    .lines th,
    .lines td {
      border: 1px solid #3b3b3b;
      padding: 1px 3px;
      vertical-align: middle;
    }

    .meta th,
    .fromto th,
    .lines th {
      text-align: left;
      font-size: 8px;
      font-weight: 700;
      background: #e9e9e9;
    }

    .meta td,
    .fromto td {
      font-size: 8px;
      background: #f1f1f1;
    }

    .fromto {
      margin-top: 3px;
    }

    .fromto td {
      height: 26px;
      vertical-align: top;
      padding-top: 1px;
      line-height: 1.05;
      background: #efefef;
    }

    .field-label {
      font-weight: 700;
      margin-right: 4px;
    }

    .lines {
      margin-top: 3px;
    }

    .lines th {
      background: #e5e5e5;
      height: 13px;
      font-size: 8px;
    }

    .lines td {
      height: 11px;
      font-size: 8px;
      background: #efefef;
      line-height: 1;
    }

    .w-waybill { width: 19%; }
    .w-desc { width: 62%; }
    .w-cod { width: 19%; text-align: right; }

    .text-right { text-align: right; }
    .truncate {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  </style>
</head>
<body>
@php
  $logoDataUri = null;
  $logoSource = $sender['logo'] ?? null;
  if ($logoSource) {
    if (str_starts_with($logoSource, 'data:image/')) {
      $logoDataUri = $logoSource;
    } else {
      $logoBinary = null;
      $logoMime = 'image/png';
      $normalized = ltrim((string) $logoSource, '/');

      if (\Illuminate\Support\Facades\Storage::disk('public')->exists($normalized)) {
        $logoBinary = \Illuminate\Support\Facades\Storage::disk('public')->get($normalized);
        $logoMime = \Illuminate\Support\Facades\Storage::disk('public')->mimeType($normalized) ?: $logoMime;
      } elseif (str_starts_with($logoSource, 'http://') || str_starts_with($logoSource, 'https://')) {
        $remote = @file_get_contents($logoSource);
        if ($remote !== false) {
          $logoBinary = $remote;
          $finfo = new \finfo(FILEINFO_MIME_TYPE);
          $logoMime = $finfo->buffer($logoBinary) ?: $logoMime;
        }
      } else {
        $candidatePathPublic = public_path($normalized);
        $candidatePathStorage = str_starts_with($normalized, 'storage/')
          ? public_path($normalized)
          : public_path('storage/' . $normalized);

        foreach ([$candidatePathPublic, $candidatePathStorage] as $candidatePath) {
          if (is_file($candidatePath)) {
            $logoBinary = @file_get_contents($candidatePath);
            $detected = @mime_content_type($candidatePath);
            if ($detected) {
              $logoMime = $detected;
            }
            break;
          }
        }
      }

      if ($logoBinary) {
        $logoDataUri = 'data:' . $logoMime . ';base64,' . base64_encode($logoBinary);
      }
    }
  }
@endphp

  <div class="page">
    <div class="title-row">
      <h1 class="title">DISPATCH NOTE</h1>
      @if($logoDataUri)
        <img class="logo" src="{{ $logoDataUri }}" alt="logo" />
      @else
        <span class="logo-fallback">POWER</span>
      @endif
    </div>

    <table class="meta">
      <tr>
        <th style="width: 28%;">Dispatch Note No:</th>
        <td style="width: 24%;">{{ $dispatch_note_no }}</td>
        <th style="width: 10%;">Date:</th>
        <td style="width: 18%;">{{ $dispatch_date }}</td>
        <th style="width: 8%;">Time:</th>
        <td style="width: 12%;">{{ $dispatch_time }}</td>
      </tr>
    </table>

    <table class="fromto">
      <tr>
        <th style="width: 50%;">From (Sender)</th>
        <th style="width: 50%;">To (Receiver)</th>
      </tr>
      <tr>
        <td>
          <div><span class="field-label">Name:</span>{{ $sender['name'] ?: '--------------' }}</div>
          <div><span class="field-label">Address:</span>{{ $sender['address'] ?: '--------------' }}</div>
          <div><span class="field-label">Contact:</span>{{ $sender['contact'] ?: '--------------' }}</div>
        </td>
        <td>
          <div><span class="field-label">Name:</span>{{ $receiver['name'] ?: '--------------' }}</div>
          <div><span class="field-label">Address:</span>{{ $receiver['address'] ?: '--------------' }}</div>
          <div><span class="field-label">Contact:</span>{{ $receiver['contact'] ?: '--------------' }}</div>
        </td>
      </tr>
    </table>

    <table class="lines">
      <thead>
        <tr>
          <th class="w-waybill">Waybill ID</th>
          <th class="w-desc">Description</th>
          <th class="w-cod">COD Amount</th>
        </tr>
      </thead>
      <tbody>
      @foreach($first_page_rows as $row)
        <tr>
          <td class="w-waybill truncate">{{ $row['waybill_id'] }}</td>
          <td class="w-desc truncate">{{ $row['description'] }}</td>
          <td class="w-cod text-right">
            @if(!is_null($row['cod_amount']) && $row['cod_amount'] !== '')
              {{ number_format((float) $row['cod_amount'], 2) }}
            @endif
          </td>
        </tr>
      @endforeach
      </tbody>
    </table>
  </div>

@foreach($other_pages as $pageRows)
  <div class="page">
    <table class="lines" style="margin-top: 0;">
      <thead>
        <tr>
          <th class="w-waybill">Waybill ID</th>
          <th class="w-desc">Description</th>
          <th class="w-cod">COD Amount</th>
        </tr>
      </thead>
      <tbody>
      @foreach($pageRows as $row)
        <tr>
          <td class="w-waybill truncate">{{ $row['waybill_id'] }}</td>
          <td class="w-desc truncate">{{ $row['description'] }}</td>
          <td class="w-cod text-right">
            @if(!is_null($row['cod_amount']) && $row['cod_amount'] !== '')
              {{ number_format((float) $row['cod_amount'], 2) }}
            @endif
          </td>
        </tr>
      @endforeach
      </tbody>
    </table>
  </div>
@endforeach
</body>
</html>
