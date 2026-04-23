function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function buildBirthDate(year, dayOfYear) {
  const maxDay = isLeapYear(year) ? 366 : 365

  if (dayOfYear < 1 || dayOfYear > maxDay) {
    return null
  }

  const date = new Date(Date.UTC(year, 0, dayOfYear))
  return Number.isNaN(date.getTime()) ? null : date
}

export function parseSriLankanNic(value) {
  const raw = String(value || '').trim().toUpperCase()

  if (!raw) {
    return null
  }

  let year
  let dayCode

  if (/^[0-9]{9}[VX]$/.test(raw)) {
    year = 1900 + Number(raw.slice(0, 2))
    dayCode = Number(raw.slice(2, 5))
  } else if (/^[0-9]{12}$/.test(raw)) {
    year = Number(raw.slice(0, 4))
    dayCode = Number(raw.slice(4, 7))
  } else {
    return { valid: false, message: 'Enter a valid Sri Lankan NIC number.' }
  }

  const isFemale = dayCode > 500
  const normalizedDayCode = isFemale ? dayCode - 500 : dayCode
  const birthDate = buildBirthDate(year, normalizedDayCode)

  if (!birthDate) {
    return { valid: false, message: 'This NIC number does not contain a valid birth date.' }
  }

  return {
    valid: true,
    birthDate,
    formattedBirthDate: birthDate.toLocaleDateString('en-LK', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }),
    gender: isFemale ? 'Female' : 'Male',
  }
}