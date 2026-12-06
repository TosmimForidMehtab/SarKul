import { Call } from "../models/call.model.js";
import { Engineer } from "../models/engineer.model.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { generateCallId } from "../utils/idGenerator.js";
import { parseQueryParams, formatPaginatedResponse } from "../utils/apiFeatures.js";
import { sendCallClosedNotification } from "../utils/brevoMailer.js";

const releaseAssignedEngineers = async (call) => {
    if (!Array.isArray(call?.engineersAssigned) || call.engineersAssigned.length === 0) {
        return;
    }
    await Promise.all(
        call.engineersAssigned.map(async (engineerRef) => {
            const engineerId = engineerRef?._id || engineerRef;
            const engineer = await Engineer.findById(engineerId);
            if (!engineer) return;
            engineer.assignedTo = (engineer.assignedTo || []).filter(
                (id) => id !== call.callId
            );
            await engineer.save();
        })
    );
};



export const createCall = async (req, res) => {
    try {
        const {
            serialNumber,
            customerName,
            customerCode,
            contactNumber,
            customerEmail,
            customerAddress,
            problemDescription,
            status,
            category,
            itemName,
            itemModelNumber,
            userName,
        } = req.body;

        const call = await Call.create({
            serialNumber,
            customerName,
            customerCode,
            contactNumber,
            customerEmail,
            customerAddress,
            problemDescription,
            status,
            category,
            itemName,
            itemModelNumber,
            userName,
        });
        call.callId = generateCallId();
        await call.save();

        return res
            .status(201)
            .json(
                new ApiResponse(201, call.callId, "Call created successfully")
            );
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(new ApiResponse(error.statusCode, null, error.message));
    }
};

export const getAllCalls = async (req, res) => {
    try {
        const { filter, sort, page, limit, skip } = parseQueryParams(req.query, ["callId", "serialNumber", "customerName", "customerCode", "contactNumber"]);
        
        const total = await Call.countDocuments(filter);
        
        const calls = await Call.aggregate([
            {
                $match: filter,
            },
            { $sort: sort },
            { $skip: skip },
            { $limit: limit },
            {
                $lookup: {
                    from: "engineers",
                    localField: "engineersAssigned",
                    foreignField: "_id",
                    as: "engineersAssignedData",
                },
            },
            {
                $addFields: {
                    engineersAssigned: {
                        $map: {
                            input: "$engineersAssignedData",
                            as: "engineer",
                            in: {
                                engineerName: "$$engineer.employeeName",
                                engineerCode: "$$engineer.employeeCode",
                                engineerContact: "$$engineer.employeeContact",
                            },
                        },
                    },
                },
            },
            {
                $project: {
                    engineersAssignedData: 0,
                },
            },
        ]);
        
        const result = formatPaginatedResponse(calls, total, page, limit);
        return res.status(200).json(new ApiResponse(200, result, "Calls retrieved successfully"));
    } catch (error) {
        return res.status(error.statusCode || 500).json(new ApiResponse(error.statusCode, null, error.message || "Something went wrong while retrieving Calls"));
    }
};

export const getCallById = async (req, res) => {
    try {
        const call = await Call.findOne({ callId: req.params.callId }).populate(
            {
                path: "engineersAssigned",
                select: "employeeName employeeCode employeeContact",
            }
        );
        if (!call) {
            throw new ApiError(404, "Call not found");
        }
        return res
            .status(200)
            .json(new ApiResponse(200, call, "Call retrieved successfully"));
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode,
                    null,
                    error.message ||
                        "Something went wrong while retrieving call"
                )
            );
    }
};

export const updateCall = async (req, res) => {
    try {
        const { callId } = req.params;
        if (!callId) {
            throw new ApiError(400, "Call ID is required");
        }
        const {
            customerRemark,
            engineerRemark,
            partStatus: itemStatus,
            action,
            status,
        } = req.body;

        const existingCall = await Call.findOne({
            $or: [{ callId }, { callNumber: callId }],
        });
        if (!existingCall) {
            throw new ApiError(404, `Call with id ${callId} not found`);
        }

        const wasAlreadyCompleted = existingCall.status === "completed";

        const updateData = {};
        if (customerRemark !== undefined) updateData.customerRemark = customerRemark;
        if (engineerRemark !== undefined) updateData.engineerRemark = engineerRemark;
        if (itemStatus !== undefined) updateData.itemStatus = itemStatus;
        if (action !== undefined) updateData.action = action;
        else if (itemStatus !== undefined) updateData.action = itemStatus;

        if (status) {
            updateData.status = status;
            if (status === "completed" && !existingCall.closedAt) {
                updateData.closedAt = new Date();
            }
        }
        if (itemStatus === "serviceAndClose" || itemStatus === "cancelAndClose") {
            updateData.status = "completed";
            if (!existingCall.closedAt) {
                updateData.closedAt = new Date();
            }
        }

        const call = await Call.findOneAndUpdate(
            { $or: [{ callId }, { callNumber: callId }] },
            updateData,
            { new: true }
        ).populate({
            path: "engineersAssigned",
            select: "employeeName employeeCode employeeContact",
        });

        let emailStatus = null;
        if (!wasAlreadyCompleted && call.status === "completed") {
            await releaseAssignedEngineers(call);
            emailStatus = await sendCallClosedNotification(call);
        }

        return res.status(200).json(
            new ApiResponse(
                200,
                { ...call.toObject(), emailStatus },
                "Call updated successfully"
            )
        );
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode,
                    null,
                    error.message || "Something went wrong while updating call"
                )
            );
    }
};

export const deleteCall = async (req, res) => {
    try {
        const response = await Call.findOneAndDelete({
            callId: req.params.callId,
        });
        if (!response) {
            throw new ApiError(404, "Call not found");
        }
        return res
            .status(200)
            .json(new ApiResponse(200, null, "Call deleted successfully"));
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode,
                    null,
                    error.message || "Something went wrong while deleting call"
                )
            );
    }
};

export const getPendingCalls = async (req, res) => {
    try {
        const { filter, sort, limit, skip, page } = parseQueryParams(req.query, ["callId", "serialNumber", "customerName", "customerCode", "contactNumber"]);
        filter.status = "pending";

        const total = await Call.countDocuments(filter);
        const calls = await Call.find(filter)
            .populate({
                path: "engineersAssigned",
                select: "employeeName employeeCode employeeContact",
            })
            .sort(sort)
            .skip(skip)
            .limit(limit);

        return res
            .status(200)
            .json(new ApiResponse(200, formatPaginatedResponse(calls, total, page, limit), "Calls retrieved successfully"));
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode,
                    null,
                    error.message || "Something went wrong while retrieving calls"
                )
            );
    }
};

export const getCompletedCalls = async (req, res) => {
    try {
        const { filter, sort, limit, skip, page } = parseQueryParams(req.query, ["callId", "serialNumber", "customerName", "customerCode", "contactNumber"]);
        filter.status = "completed";

        const total = await Call.countDocuments(filter);
        const calls = await Call.find(filter)
            .populate({
                path: "engineersAssigned",
                select: "employeeName employeeCode employeeContact",
            })
            .sort(sort)
            .skip(skip)
            .limit(limit);

        return res
            .status(200)
            .json(new ApiResponse(200, formatPaginatedResponse(calls, total, page, limit), "Calls retrieved successfully"));
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode,
                    null,
                    error.message || "Something went wrong while retrieving calls"
                )
            );
    }
};

export const assignCallToEngineer = async (req, res) => {
    try {
        const { callId, callNumber, engineerName, employeeName, engineerCode } = req.body;
        const targetCallId = callId || callNumber;
        const targetName = engineerName || employeeName;

        const call = await Call.findOne({
            $or: [{ callId: targetCallId }, { callNumber: targetCallId }]
        });
        if (!call) {
            throw new ApiError(404, `Call with id ${targetCallId} not found`);
        }
        if (call.status !== "pending") {
            throw new ApiError(400, `Call with id ${targetCallId} is already closed`);
        }

        let engineer = null;
        if (targetName) {
            engineer = await Engineer.findOne({
                employeeName: { $regex: new RegExp(`^${targetName.trim()}$`, "i") }
            });
        } else if (engineerCode) {
            engineer = await Engineer.findOne({
                employeeCode: parseInt(engineerCode, 10) || engineerCode
            });
        }

        if (!engineer) {
            throw new ApiError(
                404,
                `Engineer ${targetName || engineerCode} not found`
            );
        }
        if (call.engineersAssigned.includes(engineer._id)) {
            throw new ApiError(
                400,
                `Engineer with name ${engineer.employeeName} is already assigned to this call`
            );
        }

        call.engineersAssigned.push(engineer._id);
        await call.save();
        engineer.assignedTo.push(call.callId);
        await engineer.save();
        return res
            .status(200)
            .json(new ApiResponse(200, null, "Call assigned successfully"));
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode,
                    null,
                    error.message || "Something went wrong while assigning call"
                )
            );
    }
};

export const closeCall = async (req, res) => {
    try {
        const { callId } = req.params;
        const call = await Call.findOne({ callId }).populate({
            path: "engineersAssigned",
            select: "employeeName employeeCode employeeContact",
        });
        if (!call) {
            throw new ApiError(404, `Call with id ${callId} not found`);
        }
        if (call.engineersAssigned.length === 0) {
            throw new ApiError(
                400,
                `Call with id ${callId} is not assigned to any engineer`
            );
        }
        if (call.status !== "pending") {
            throw new ApiError(400, `Call with id ${callId} is already closed`);
        }
        call.status = "completed";
        call.closedAt = new Date();
        if (!call.action) {
            call.action = call.itemStatus || "Closed";
        }
        await call.save();
        await releaseAssignedEngineers(call);

        const emailStatus = await sendCallClosedNotification(call);

        return res.status(200).json(
            new ApiResponse(
                200,
                { callId: call.callId, status: call.status, emailStatus },
                "Call closed successfully"
            )
        );
    } catch (error) {
        return res
            .status(error.statusCode || 500)
            .json(
                new ApiResponse(
                    error.statusCode,
                    null,
                    error.message || "Something went wrong while closing call"
                )
            );
    }
};
export const lookupCalls = async (req, res) => {
    try {
        const query = req.query.q || "";
        const limit = parseInt(req.query.limit, 10) || 10;
        const calls = await Call.find({
            $or: [
                { callId: { $regex: query, $options: "i" } },
                { serialNumber: { $regex: query, $options: "i" } },
                { customerName: { $regex: query, $options: "i" } }
            ]
        }).select("callId serialNumber customerName").limit(limit);
        return res.status(200).json(new ApiResponse(200, calls, "Lookup successful"));
    } catch (error) {
        return res.status(error.statusCode || 500).json(new ApiResponse(error.statusCode, null, error.message));
    }
};
