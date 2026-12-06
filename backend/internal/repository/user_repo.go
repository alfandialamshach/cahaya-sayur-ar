package repository

import (
	"errors"
	"strings"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/phone"

	"gorm.io/gorm"
)

type UserRepository interface {
	FindByID(id uint) (*model.User, error)
	FindByEmail(email string) (*model.User, error)
	FindByUsernameOrEmail(identifier string) (*model.User, error)
	// FindByPhone mencari nomor HP yang sudah dinormalkan (62xxxxxxxx).
	FindByPhone(phone string) (*model.User, error)
	Create(user *model.User) error
	Update(user *model.User) error
	// BumpTokenVersion mencabut semua sesi (JWT) milik user.
	BumpTokenVersion(id uint) error
}

type userRepo struct {
	db *gorm.DB
}

func NewUserRepository(db *gorm.DB) UserRepository {
	return &userRepo{db: db}
}

func (r *userRepo) BumpTokenVersion(id uint) error {
	return affected(r.db.Model(&model.User{}).Where("id = ?", id).UpdateColumn("token_version", gorm.Expr("token_version + 1")))
}

func (r *userRepo) FindByID(id uint) (*model.User, error) {
	var user model.User
	err := r.db.Where("id = ?", id).First(&user).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *userRepo) FindByEmail(email string) (*model.User, error) {
	var user model.User
	err := r.db.Where("email = ?", email).First(&user).Error
	if err != nil {
		return nil, err
	}
	return &user, nil
}

// FindByUsernameOrEmail mencari username/email lebih dulu. Nomor HP dipakai hanya bila isiannya berupa nomor:
// kolom HP bebas diisi dan tidak unik pada data lama, jadi tidak boleh menggeser kecocokan email/username.
func (r *userRepo) FindByUsernameOrEmail(identifier string) (*model.User, error) {
	var user model.User
	err := r.db.Where("username = ? OR email = ?", identifier, identifier).First(&user).Error
	if errors.Is(err, gorm.ErrRecordNotFound) && !strings.Contains(identifier, "@") {
		if n := phone.Normalize(identifier); n != "" {
			err = r.db.Where("phone IN ?", []string{identifier, n}).Order("id").First(&user).Error
		}
	}
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *userRepo) FindByPhone(phone string) (*model.User, error) {
	var user model.User
	if err := r.db.Where("phone = ?", phone).First(&user).Error; err != nil {
		return nil, err
	}
	return &user, nil
}

func (r *userRepo) Create(user *model.User) error {
	return r.db.Create(user).Error
}

func (r *userRepo) Update(user *model.User) error {
	return r.db.Save(user).Error
}
