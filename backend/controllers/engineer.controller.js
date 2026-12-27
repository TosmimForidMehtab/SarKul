import { parseQueryParams, formatPaginatedResponse } from "../utils/apiFeatures.js";
import { Engineer } from "../models/engineer.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { generateEngineerId } from "../utils/idGenerator.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import validator from "validator";

export const createEngineer = async (req, res) => {
    try {
        const {
            employeeName,
            employeeDOB,
            employeeAddress,
            employeeEmail,
            employeeDesignation,
            employeeContact,
            joinDate,
            qualification,
            reference,
            salary,
            skills,
            experience,
        } = req.body;
        if (employeeDOB > joinDate) {
            throw new ApiError(
                400,
                "Employee DOB cannot be greater than Join date"
            );
        }
        const idProofLocalPath = req.files?.idProof?.[0]?.path;
        const certificateLocalPath = req.files?.certificate?.[0]?.path;

        if (!idProofLocalPath) {
            throw new ApiError(400, "Id Proof is required");
        }
        if (!certificateLocalPath) {
            throw new ApiError(400, "Qualification is required");
        }
        const idProofUrl = await uploadOnCloudinary(idProofLocalPath);
        const certificateUrl = await uploadOnCloudinary(certificateLocalPath);
        if (!idProofUrl) {
            throw new ApiError(500, "Failed to upload id proof");
        }
        if (!certificateUrl) {
            throw new ApiError(500, "Failed to upload qualification");
        }
        // console.log(idProofUrl, certificateUrl);
        const engineer = await Engineer.create({
            employeeName,
            employeeDOB,
            employeeAddress,
            employeeEmail,
            employeeDesignation,
            employeeContact,
            joinDate,
            qualification,
            reference,
            salary,
            skills,
            experience,
            idProof: idProofUrl,
            certificate: certificateUrl,
        });
        if (!engineer) {
            throw new ApiError(500, "Failed to create engineer");
        }
        engineer.employeeCode = generateEngineerId();
        await engineer.save();
        return res
            .status(200)
            .json(
                new ApiResponse(201, engineer, "Engineer created successfully")
            );
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode,
                    null,
                    error.message ||
                    "Something went wrong while creating engineer"
                )
            );
    }
};

export const updateEngineer = async (req, res) => {
    try {
        const employeeCode = Number(req.params.employeeCode);
        if (Number.isNaN(employeeCode)) {
            throw new ApiError(400, "Valid employee code is required");
        }

        const {
            status,
            resignedAt,
            incrementDueDate,
            remarks,
            increementAmount,
            revisedDesignation,
            revisedSalary,
            employeeName,
            employeeContact,
            employeeEmail,
            employeeAddress,
            qualification,
            experience,
            reference,
            skills,
        } = req.body;

        const engineer = await Engineer.findOne({ employeeCode });
        if (!engineer) {
            throw new ApiError(404, "Engineer not found");
        }

        if (status !== undefined && status !== "") {
            const normalizedStatus = String(status).trim().toLowerCase();
            if (!["active", "inactive", "resigned"].includes(normalizedStatus)) {
                throw new ApiError(400, "Status must be active, inactive, or resigned");
            }
            engineer.status = normalizedStatus;
        }

        if (resignedAt !== undefined) {
            if (resignedAt === "" || resignedAt === null) {
                engineer.resignedAt = undefined;
            } else {
                const parsedResignDate = new Date(resignedAt);
                if (Number.isNaN(parsedResignDate.getTime())) {
                    throw new ApiError(400, "Invalid resign date");
                }
                if (engineer.joinDate && new Date(engineer.joinDate) > parsedResignDate) {
                    throw new ApiError(
                        400,
                        "Resign date cannot be earlier than joining date"
                    );
                }
                engineer.resignedAt = parsedResignDate;
            }
        }

        if (engineer.status === "resigned" && !engineer.resignedAt) {
            throw new ApiError(400, "Resign date is required when status is resigned");
        }

        if (incrementDueDate !== undefined) {
            if (incrementDueDate === "" || incrementDueDate === null) {
                engineer.incrementDueDate = undefined;
            } else {
                const parsedIncrementDate = new Date(incrementDueDate);
                if (Number.isNaN(parsedIncrementDate.getTime())) {
                    throw new ApiError(400, "Invalid increment due date");
                }
                engineer.incrementDueDate = parsedIncrementDate;
            }
        }

        if (remarks !== undefined) {
            engineer.remarks = String(remarks).trim();
        }

        if (revisedSalary !== undefined && revisedSalary !== "") {
            const parsedSalary = Number(revisedSalary);
            if (Number.isNaN(parsedSalary) || parsedSalary < 0) {
                throw new ApiError(400, "New CTC / salary must be a valid non-negative number");
            }
            engineer.salary = parsedSalary;
            engineer.revisedSalary = String(parsedSalary);
        }

        if (revisedDesignation !== undefined && String(revisedDesignation).trim() !== "") {
            const trimmedDesignation = String(revisedDesignation).trim();
            engineer.employeeDesignation = trimmedDesignation;
            engineer.revisedDesignation = trimmedDesignation;
        }

        if (increementAmount !== undefined) {
            if (increementAmount === "" || increementAmount === null) {
                engineer.increementAmount = "";
            } else {
                const parsedIncrement = Number(increementAmount);
                if (Number.isNaN(parsedIncrement) || parsedIncrement < 0) {
                    throw new ApiError(400, "Increment amount must be a valid non-negative number");
                }
                engineer.increementAmount = String(parsedIncrement);
            }
        }

        if (employeeName !== undefined) {
            const trimmedName = String(employeeName).trim();
            if (!trimmedName) {
                throw new ApiError(400, "Employee name cannot be empty");
            }
            engineer.employeeName = trimmedName;
        }

        if (employeeContact !== undefined) {
            const trimmedContact = String(employeeContact).trim();
            if (!validator.isMobilePhone(trimmedContact)) {
                throw new ApiError(400, "Invalid mobile number");
            }
            engineer.employeeContact = trimmedContact;
        }

        if (employeeEmail !== undefined) {
            const trimmedEmail = String(employeeEmail).trim();
            if (!validator.isEmail(trimmedEmail)) {
                throw new ApiError(400, "Invalid email address");
            }
            engineer.employeeEmail = trimmedEmail;
        }

        if (employeeAddress !== undefined) {
            const trimmedAddress = String(employeeAddress).trim();
            if (!trimmedAddress) {
                throw new ApiError(400, "Employee address cannot be empty");
            }
            engineer.employeeAddress = trimmedAddress;
        }

        if (qualification !== undefined) {
            const trimmedQual = String(qualification).trim();
            if (!trimmedQual) {
                throw new ApiError(400, "Qualification cannot be empty");
            }
            engineer.qualification = trimmedQual;
        }

        if (experience !== undefined) {
            engineer.experience = String(experience).trim();
        }

        if (reference !== undefined) {
            engineer.reference = String(reference).trim();
        }

        if (skills !== undefined) {
            if (Array.isArray(skills)) {
                engineer.skills = skills.map((s) => String(s).trim()).filter(Boolean);
            } else if (typeof skills === "string") {
                engineer.skills = skills
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean);
            }
        }

        await engineer.save();
        const updatedObj = engineer.toObject();
        updatedObj.status = updatedObj.status || "active";

        return res
            .status(200)
            .json(
                new ApiResponse(200, updatedObj, "Engineer updated successfully")
            );
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode || 500,
                    null,
                    error.message ||
                    "Something went wrong while updating engineer"
                )
            );
    }
};

export const getEngineer = async (req, res) => {
    try {
        const employeeCode = Number(req.params.employeeCode);
        if (Number.isNaN(employeeCode)) {
            throw new ApiError(400, "Valid employee code is required");
        }

        const engineer = await Engineer.findOne({ employeeCode }).lean();

        if (!engineer) {
            throw new ApiError(404, "Engineer not found");
        }

        // Get all keys defined in schema
        const schemaKeys = Object.keys(Engineer.schema.paths).filter(
            (key) => !["__v", "_id"].includes(key)
        );

        // Normalize: include all schema keys with default `null` if missing
        const completeEngineer = {};

        schemaKeys.forEach((key) => {
            completeEngineer[key] = engineer[key] ?? null;
        });

        completeEngineer.status = engineer.status || "active";
        // Include _id separately if needed
        completeEngineer["_id"] = engineer["_id"];

        return res.status(200).json(
            new ApiResponse(200, completeEngineer, "Engineer retrieved successfully")
        );

    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode || 500,
                    null,
                    error.message ||
                    "Something went wrong while retrieving engineer"
                )
            );
    }
};

export const getAllEngineers = async (req, res) => {
    try {
        const { filter, sort, page, limit, skip } = parseQueryParams(req.query, ["employeeName", "employeeContact", "employeeEmail"]);

        if (req.query.search) {
            const escapedSearch = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const codeRegexCondition = {
                $expr: {
                    $regexMatch: {
                        input: { $toString: "$employeeCode" },
                        regex: escapedSearch,
                        options: "i",
                    },
                },
            };
            if (Array.isArray(filter.$or)) {
                filter.$or.push(codeRegexCondition);
            } else {
                filter.$or = [codeRegexCondition];
            }
        }
        
        if (req.query.status) {
            const statusVal = req.query.status.toLowerCase();
            delete filter.status;
            if (statusVal === "active") {
                const activeConditions = [
                    { status: { $regex: /^active$/i } },
                    { status: { $exists: false } },
                    { status: null },
                    { status: "" },
                ];
                if (filter.$or) {
                    filter.$and = [{ $or: filter.$or }, { $or: activeConditions }];
                    delete filter.$or;
                } else {
                    filter.$or = activeConditions;
                }
            } else {
                filter.status = { $regex: new RegExp(`^${statusVal}$`, "i") };
            }
        }

        const total = await Engineer.countDocuments(filter);
        
        const engineers = await Engineer.aggregate([
            {
                $match: filter,
            },
            { $sort: sort },
            { $skip: skip },
            { $limit: limit },
        ]);
        
        const formattedEngineers = engineers.map(eng => ({
            ...eng,
            status: eng.status || "active"
        }));
        
        const result = formatPaginatedResponse(formattedEngineers, total, page, limit);
        return res.status(200).json(new ApiResponse(200, result, "Engineers retrieved successfully"));
    } catch (error) {
        return res.status(error.statusCode || 500).json(new ApiResponse(error.statusCode || 500, null, error.message || "Something went wrong while retrieving Engineers"));
    }
};

export const lookupEngineers = async (req, res) => {
    try {
        const query = (req.query.q || "").trim();
        const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const limit = parseInt(req.query.limit, 10) || 10;
        const filter = query
            ? {
                  $or: [
                      { employeeName: { $regex: escapedQuery, $options: "i" } },
                      {
                          $expr: {
                              $regexMatch: {
                                  input: { $toString: "$employeeCode" },
                                  regex: escapedQuery,
                                  options: "i",
                              },
                          },
                      },
                  ],
              }
            : {};
        const engineers = await Engineer.find(filter)
            .select("employeeName employeeCode status")
            .limit(limit);
        return res.status(200).json(new ApiResponse(200, engineers, "Lookup successful"));
    } catch (error) {
        return res.status(error.statusCode || 500).json(new ApiResponse(error.statusCode || 500, null, error.message));
    }
};
