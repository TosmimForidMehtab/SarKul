import { ApiResponse } from "../utils/ApiResponse.js";

export const createEngineerValidation = async (req, res, next) => {
    const {
        employeeName,
        employeeDOB,
        employeeAddress,
        employeeDesignation,
        employeeContact,
        joinDate,
        qualification,
        salary,
        employeeEmail,
    } = req.body;

    if (
        !employeeName ||
        !employeeDOB ||
        !employeeAddress ||
        !employeeDesignation ||
        !employeeContact ||
        !joinDate ||
        !qualification ||
        !salary ||
        !employeeEmail
    ) {
        return res
            .status(400)
            .json(new ApiResponse(400, null, "All fields are required"));
    }
    next();
};

const UPDATABLE_ENGINEER_FIELDS = [
    "status",
    "resignedAt",
    "incrementDueDate",
    "remarks",
    "revisedSalary",
    "revisedDesignation",
    "increementAmount",
    "employeeName",
    "employeeContact",
    "employeeEmail",
    "employeeAddress",
    "qualification",
    "experience",
    "reference",
    "skills",
];

export const updateEngineerValidation = async (req, res, next) => {
    const { employeeCode } = req.params;
    if (!employeeCode || Number.isNaN(Number(employeeCode))) {
        return res
            .status(400)
            .json(new ApiResponse(400, null, "Valid employee code is required"));
    }

    const hasAnyField = UPDATABLE_ENGINEER_FIELDS.some(
        (field) => req.body[field] !== undefined
    );

    if (!hasAnyField) {
        return res
            .status(400)
            .json(new ApiResponse(400, null, "At least one field is required to update"));
    }
    next();
};

export const getEngineerValidation = async (req, res, next) => {
    if (!(req.params.employeeCode || req.query.q)) {
        return res
            .status(400)
            .json(
                new ApiResponse(400, null, "Employee code or name is required")
            );
    }
    if (req.params.employeeCode && Number.isNaN(Number(req.params.employeeCode))) {
        return res
            .status(400)
            .json(new ApiResponse(400, null, "Employee code must be numeric"));
    }
    next();
};
