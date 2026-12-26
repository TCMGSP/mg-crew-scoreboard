const INSTALL_TASK_TYPE_IDS = [
  "22NqWdTs3hQi",
  "22NtUPj6dSih",
  "22PbjyWR57Ju",
  "22Nu27qkKSXW",
];
const EMPLOYEE_OUT_TASK_TYPE_ID = "22Nu27qkKSXW";
const SUB_INSTALL_TASK_TYPE_ID = "22Nte9AtZAkp";

function isSubInstallTask(taskTypeId, taskTypeName) {
  if (taskTypeId === SUB_INSTALL_TASK_TYPE_ID) return true;
  const name = taskTypeName ?? "";
  return name === "05: Install - Sub" || /install\s*-\s*sub/i.test(name);
}

function isInstallTask(task) {
  const typeId = task.taskType?.id ?? "";
  const typeName = task.taskType?.name ?? "";
  if (isSubInstallTask(typeId, typeName)) return false;
  if (typeId === EMPLOYEE_OUT_TASK_TYPE_ID) return false;
  if (INSTALL_TASK_TYPE_IDS.includes(typeId)) return true;
  return /crew|install/i.test(typeName) && !/employee out/i.test(typeName);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

assert(!INSTALL_TASK_TYPE_IDS.includes(SUB_INSTALL_TASK_TYPE_ID), "sub type id removed");
assert(
  isInstallTask({ taskType: { id: "22Nte9AtZAkp", name: "05: Install - Sub" } }) === false,
  "sub id excluded before install regex",
);
assert(
  isInstallTask({ taskType: { id: "other", name: "05: Install - Sub" } }) === false,
  "sub name excluded",
);
assert(
  isInstallTask({ taskType: { id: "other", name: "Install - Sub" } }) === false,
  "install-sub regex excluded",
);
assert(
  isInstallTask({ taskType: { id: "22NqWdTs3hQi", name: "02: Martin Crew" } }) === true,
  "in-house crew task kept",
);
assert(
  isInstallTask({ taskType: { id: "22Nu27qkKSXW", name: "11: Employee Out" } }) === false,
  "employee out excluded",
);
console.log("install task filters ok");
