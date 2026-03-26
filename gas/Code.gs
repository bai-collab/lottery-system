const SPREADSHEET_ID = '在此填入_Sheet_ID'; // TODO: 部署前填寫

// ==========================================
// API 路由
// ==========================================

function doGet(e) {
  return handleRequest(e, 'GET');
}

function doPost(e) {
  return handleRequest(e, 'POST');
}

// 處理 CORS 預檢請求
function doOptions(e) {
  return createResponse({ status: 'ok' });
}

function handleRequest(e, method) {
  try {
    const action = e.parameter.action;
    let payload = {};

    if (method === 'POST' && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    }

    let result;

    switch (action) {
      case 'getStudents':
        result = getStudents();
        break;
      case 'getPrizes':
        result = getPrizes();
        break;
      case 'getChallengeStatus':
        result = getChallengeStatus();
        break;
      case 'getLotteryHistory':
        result = getLotteryHistory(e.parameter.year);
        break;
      case 'importStudents':
        result = importStudents(payload.data);
        break;
      case 'upsertStudent':
        result = upsertStudent(payload);
        break;
      case 'deleteStudent':
        result = deleteStudent(payload.studentId);
        break;
      case 'upsertPrize':
        result = upsertPrize(payload);
        break;
      case 'deletePrize':
        result = deletePrize(payload.id);
        break;
      case 'updateChallenge':
        result = updateChallenge(payload.studentId, payload.status);
        break;
      case 'drawLottery':
        result = drawLottery(payload);
        break;
      case 'saveLotteryResult':
        result = saveLotteryResult(payload);
        break;
      case 'resetYear':
        result = resetYear(payload.password);
        break;
      case 'initSheets': // 初始化
        result = initSheets();
        break;
      default:
        throw new Error('Unknown action: ' + action);
    }

    return createResponse({ status: 'success', data: result });
  } catch (error) {
    return createResponse({ status: 'error', message: error.message, stack: error.stack }, 400);
  }
}

function createResponse(data, statusCode = 200) {
  const output = ContentService.createTextOutput(JSON.stringify(data));
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}

// ==========================================
// 輔助函式
// ==========================================

function getSheet(sheetName) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return ss.getSheetByName(sheetName);
}

function getSheetDataAsObjects(sheetName) {
  const sheet = getSheet(sheetName);
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return []; // Only headers or empty

  const headers = data[0];
  const rows = data.slice(1);
  return rows.map((row) => {
    let obj = {};
    headers.forEach((header, index) => {
      obj[header] = row[index];
    });
    return obj;
  });
}

function generateUUID() {
  return Utilities.getUuid();
}

// ==========================================
// 學生管理
// ==========================================

function getStudents() {
  return getSheetDataAsObjects('students');
}

function importStudents(studentsData) {
  const sheet = getSheet('students');
  if (!sheet) throw new Error('students sheet not found');
  
  // 保留標題列，清除內容
  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
  }

  if (!studentsData || studentsData.length === 0) return { count: 0 };

  const timestamp = new Date().toISOString();
  // 假設傳入的 studentsData 格式為 [{grade, class, studentId, name}]
  const rows = studentsData.map(s => [s.grade, s.class, s.studentId, s.name, timestamp]);
  
  sheet.getRange(2, 1, rows.length, 5).setValues(rows);
  return { count: rows.length };
}

function upsertStudent(student) {
  const sheet = getSheet('students');
  const data = sheet.getDataRange().getValues();
  const timestamp = new Date().toISOString();
  
  // 找尋是否存在該學號
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][2]) === String(student.studentId)) {
      // 更新 (年級, 班級, 學名)
      sheet.getRange(i + 1, 1).setValue(student.grade);
      sheet.getRange(i + 1, 2).setValue(student.class);
      sheet.getRange(i + 1, 4).setValue(student.name);
      return { action: 'updated', studentId: student.studentId };
    }
  }

  // 新增
  sheet.appendRow([student.grade, student.class, student.studentId, student.name, timestamp]);
  return { action: 'inserted', studentId: student.studentId };
}

function deleteStudent(studentId) {
  const sheet = getSheet('students');
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][2]) === String(studentId)) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false, message: 'Student not found' };
}

// ==========================================
// 獎品管理
// ==========================================

function getPrizes() {
  return getSheetDataAsObjects('prizes');
}

function upsertPrize(prize) {
  const sheet = getSheet('prizes');
  const data = sheet.getDataRange().getValues();
  
  if (prize.id) {
    // 更新
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(prize.id)) {
        sheet.getRange(i + 1, 2).setValue(prize.name);
        sheet.getRange(i + 1, 3).setValue(prize.total);
        return { action: 'updated', id: prize.id };
      }
    }
  }

  // 新增
  const newId = generateUUID();
  sheet.appendRow([newId, prize.name, prize.total, 0]);
  return { action: 'inserted', id: newId };
}

function deletePrize(id) {
  const sheet = getSheet('prizes');
  const data = sheet.getDataRange().getValues();
  
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false, message: 'Prize not found' };
}

// ==========================================
// 闖關記錄
// ==========================================

function getChallengeStatus() {
  return getSheetDataAsObjects('challenge_log');
}

function updateChallenge(studentId, status) {
  const sheet = getSheet('challenge_log');
  const data = sheet.getDataRange().getValues();
  const timestamp = new Date().toISOString();
  
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(studentId)) {
      sheet.getRange(i + 1, 5).setValue(status);
      sheet.getRange(i + 1, 6).setValue(timestamp);
      return { success: true, status };
    }
  }
  
  // 沒找到，表示之前沒記過，要從學生名冊抓資料來建檔
  const student = getStudentById(studentId);
  if (!student) throw new Error('Student not found in master list');

  sheet.appendRow([student.studentId, student.name, student.class, student.grade, status, timestamp]);
  return { success: true, status };
}

function getStudentById(studentId) {
  const students = getStudents();
  return students.find(s => String(s['學號']) === String(studentId));
}

// ==========================================
// 抽籤邏輯
// ==========================================

function getLotteryHistory(year) {
  const history = getSheetDataAsObjects('lottery_results');
  if (year) {
    return history.filter(h => String(h['活動年份']) === String(year));
  }
  return history;
}

function drawLottery(params) {
  const { grades, prizeId, count, requireChallenge, excludeWon } = params;
  
  if (!grades || grades.length === 0 || !prizeId || !count) {
    throw new Error('Missing parameters');
  }

  const currentYear = new Date().getFullYear().toString();
  
  // 1. 取得學生與闖關狀態
  const students = getStudents();
  const challenges = getChallengeStatus();
  
  // 建立闖關映射表 (學號 -> bool)
  const challengeMap = {};
  challenges.forEach(c => {
    // 假設 E 欄為 '已闖關(TRUE/FALSE)'
    challengeMap[c['學號']] = (c['已闖關(TRUE/FALSE)'] === true || c['已闖關(TRUE/FALSE)'] === 'TRUE' || c['已闖關(TRUE/FALSE)'] === 'true');
  });

  // 2. 取得中獎紀錄以備排除
  const history = getLotteryHistory(currentYear);
  const wonStudentIds = new Set(history.map(h => String(h['學號'])));

  // 3. 過濾候選池
  let candidates = students.filter(s => {
    // a. 年級符合
    if (!grades.includes(String(s['年級']))) return false;
    
    // b. 限制已闖關
    if (requireChallenge) {
      if (!challengeMap[s['學號']]) return false;
    }
    
    // c. 排除已中獎
    if (excludeWon) {
      if (wonStudentIds.has(String(s['學號']))) return false;
    }
    
    return true;
  });

  // 4. 檢查人數
  if (candidates.length < count) {
    return {
      success: false,
      message: `符合條件人數(${candidates.length})不足抽取數量(${count})`,
      candidatesCount: candidates.length
    };
  }

  // 5. 洗牌與抽取 (Fisher-Yates)
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  
  const winners = candidates.slice(0, count);

  return {
    success: true,
    winners,
    candidatesCount: candidates.length
  };
}

function saveLotteryResult(payload) {
  const { winners, prizeId, grades, currentYear } = payload;
  
  // 取獎品名稱並更新已抽數量
  const prizeSheet = getSheet('prizes');
  const prizeData = prizeSheet.getDataRange().getValues();
  let prizeName = 'Unknown';
  let prizeFound = false;

  for (let i = 1; i < prizeData.length; i++) {
    if (String(prizeData[i][0]) === String(prizeId)) {
      prizeName = prizeData[i][1];
      const drawnCount = Number(prizeData[i][3]) || 0;
      prizeSheet.getRange(i + 1, 4).setValue(drawnCount + winners.length);
      prizeFound = true;
      break;
    }
  }

  if (!prizeFound) throw new Error('Prize not found');

  // 寫入歷史
  const historySheet = getSheet('lottery_results');
  const batchId = generateUUID();
  const timestamp = new Date().toISOString();
  const yearToSave = currentYear || new Date().getFullYear().toString();
  const gradeStr = grades.join(',');

  const rows = winners.map(w => [
    batchId,
    yearToSave,
    timestamp,
    prizeName,
    gradeStr,
    w['學號'],
    w['姓名'],
    w['班級'],
    w['年級'],
    ''
  ]);

  // Append 寫入，為求效能不用 appendRow 跑迴圈
  historySheet.getRange(historySheet.getLastRow() + 1, 1, rows.length, 10).setValues(rows);

  return { success: true, batchId };
}

// ==========================================
// 系統運營
// ==========================================

function initSheets() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  
  const structure = {
    'students': ['年級', '班級', '學號', '姓名', '建立時間'],
    'prizes': ['獎品ID', '名稱', '總數量', '已抽數量'],
    'challenge_log': ['學號', '姓名', '班級', '年級', '已闖關(TRUE/FALSE)', '更新時間'],
    'lottery_results': ['批次ID', '活動年份', '抽籤時間', '獎品名稱', '年級範圍', '學號', '姓名', '班級', '年級', '備註']
  };

  Object.keys(structure).forEach(name => {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(structure[name]);
      // 固定標題列
      sheet.setFrozenRows(1);
    }
  });

  return { success: true };
}

function resetYear(password) {
  if (password !== 'reset2025') {
    throw new Error('Invalid password');
  }

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  
  // 1. 備份 students
  const studentsSheet = ss.getSheetByName('students');
  if (studentsSheet && studentsSheet.getLastRow() > 1) {
    backupSheetToArchive(ss, studentsSheet, 'students');
    studentsSheet.getRange(2, 1, studentsSheet.getLastRow() - 1, studentsSheet.getLastColumn()).clearContent();
  }

  // 2. 備份與清空 challenge_log
  const challengeSheet = ss.getSheetByName('challenge_log');
  if (challengeSheet && challengeSheet.getLastRow() > 1) {
    backupSheetToArchive(ss, challengeSheet, 'challenge_log');
    challengeSheet.getRange(2, 1, challengeSheet.getLastRow() - 1, challengeSheet.getLastColumn()).clearContent();
  }

  // 3. prizes: 將已抽數量歸零即可，不需刪除整列，保留獎品設定
  const prizeSheet = ss.getSheetByName('prizes');
  if (prizeSheet && prizeSheet.getLastRow() > 1) {
    prizeSheet.getRange(2, 4, prizeSheet.getLastRow() - 1, 1).setValue(0);
  }

  return { success: true, message: 'Year reset complete.' };
}

function backupSheetToArchive(ss, originalSheet, baseName) {
  const currentYear = new Date().getFullYear();
  const archiveName = `archive_${currentYear}_${baseName}`;
  
  let archiveSheet = ss.getSheetByName(archiveName);
  
  // 如果已經有了，加個 timestamp
  if (archiveSheet) {
    archiveSheet = ss.insertSheet(`${archiveName}_${Date.now()}`);
  } else {
    archiveSheet = ss.insertSheet(archiveName);
  }

  const rangeToCopy = originalSheet.getDataRange();
  rangeToCopy.copyTo(archiveSheet.getRange(1, 1));
}
